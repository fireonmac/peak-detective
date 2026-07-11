import type {
  HormuzLiveSnapshot,
  HormuzVesselClass,
  HormuzVesselObservation,
} from "./contract.ts";
import { summarizeHormuzVessels } from "./summary.ts";

export const defaultHormuzAisBoundingBox = [
  [26.05, 55.55],
  [26.95, 56.95],
] as const;

export const aisStreamPositionMessageTypes = [
  "PositionReport",
  "StandardClassBPositionReport",
  "ExtendedClassBPositionReport",
] as const;

export const aisStreamStaticMessageTypes = [
  "ShipStaticData",
  "StaticDataReport",
] as const;

export interface AisStreamVesselStaticData {
  mmsi: string;
  vesselName: string | null;
  vesselTypeCode: number | null;
  vesselType: string | null;
}

export interface AisStreamNormalizeContext {
  receivedAt: Date;
  boundingBox?: readonly [readonly [number, number], readonly [number, number]];
  staticDataByMmsi?: ReadonlyMap<string, AisStreamVesselStaticData>;
}

export type AisStreamNormalizedMessage =
  | {
      kind: "position";
      observation: HormuzVesselObservation;
    }
  | {
      kind: "static";
      staticData: AisStreamVesselStaticData;
    }
  | {
      kind: "ignored";
      reason: string;
    }
  | {
      kind: "error";
      message: string;
    };

export function normalizeAisStreamMessage(
  input: unknown,
  context: AisStreamNormalizeContext,
): AisStreamNormalizedMessage {
  if (!isRecord(input)) {
    return { kind: "ignored", reason: "message_not_object" };
  }

  if (typeof input.error === "string") {
    return { kind: "error", message: input.error };
  }

  const messageType = typeof input.MessageType === "string" ? input.MessageType : null;
  if (messageType === null) {
    return { kind: "ignored", reason: "missing_message_type" };
  }

  if (messageType === "ShipStaticData" || messageType === "StaticDataReport") {
    return normalizeStaticMessage(input, messageType);
  }

  if (!isPositionMessageType(messageType)) {
    return { kind: "ignored", reason: "unsupported_message_type" };
  }

  return normalizePositionMessage(input, messageType, context);
}

export function createHormuzLiveSnapshotFromObservations(input: {
  observations: readonly HormuzVesselObservation[];
  receivedAt: Date;
  sourceMessage?: string | null;
}): HormuzLiveSnapshot {
  const vessels = latestObservationByMmsi(input.observations);
  const observedAt = maxIsoDate(vessels.map((vessel) => vessel.observedAt));

  return {
    observedAt,
    receivedAt: input.receivedAt.toISOString(),
    freshness: freshnessForObservedAt(observedAt, input.receivedAt),
    vessels,
    summary: summarizeHormuzVessels(vessels),
    source: {
      provider: "aisstream",
      providerLabel: "AISStream",
      attributionUrl: "https://aisstream.io/",
      message: input.sourceMessage ?? null,
    },
    externalLinks: [],
    officialEvents: [],
  };
}

export function isInsideHormuzBoundingBox(
  latitude: number,
  longitude: number,
  boundingBox: readonly [readonly [number, number], readonly [number, number]] = defaultHormuzAisBoundingBox,
): boolean {
  const [[latA, lonA], [latB, lonB]] = boundingBox;
  const minLat = Math.min(latA, latB);
  const maxLat = Math.max(latA, latB);
  const minLon = Math.min(lonA, lonB);
  const maxLon = Math.max(lonA, lonB);

  return latitude >= minLat && latitude <= maxLat && longitude >= minLon && longitude <= maxLon;
}

export function classifyAisVesselType(typeCode: number | null, vesselType: string | null): HormuzVesselClass {
  if (typeCode !== null) {
    if (typeCode >= 80 && typeCode <= 89) {
      return "tanker";
    }

    if (typeCode >= 70 && typeCode <= 79) {
      return "cargo";
    }
  }

  const normalized = vesselType?.toLowerCase() ?? "";
  if (normalized.includes("lng") || normalized.includes("lpg")) {
    return "lng_lpg";
  }

  if (normalized.includes("tanker")) {
    return "tanker";
  }

  if (normalized.includes("cargo")) {
    return "cargo";
  }

  return typeCode === null && normalized.length === 0 ? "unknown" : "other";
}

function normalizePositionMessage(
  input: Record<string, unknown>,
  messageType: (typeof aisStreamPositionMessageTypes)[number],
  context: AisStreamNormalizeContext,
): AisStreamNormalizedMessage {
  const body = getMessageBody(input, messageType);
  if (body === null) {
    return { kind: "ignored", reason: "missing_position_body" };
  }

  const metadata = getMetadata(input);
  const mmsi = numberOrString(body.UserID) ?? numberOrString(metadata?.MMSI);
  const latitude = finiteNumber(body.Latitude) ?? finiteNumber(metadata?.Latitude) ?? finiteNumber(metadata?.latitude);
  const longitude = finiteNumber(body.Longitude) ?? finiteNumber(metadata?.Longitude) ?? finiteNumber(metadata?.longitude);

  if (mmsi === null || latitude === null || longitude === null) {
    return { kind: "ignored", reason: "missing_position_identity" };
  }

  if (latitude === 0 && longitude === 0) {
    return { kind: "ignored", reason: "zero_position" };
  }

  if (!isInsideHormuzBoundingBox(latitude, longitude, context.boundingBox)) {
    return { kind: "ignored", reason: "outside_hormuz_bbox" };
  }

  const staticData = context.staticDataByMmsi?.get(mmsi);
  const typeCode = finiteNumber(body.Type) ?? staticData?.vesselTypeCode ?? null;
  const metadataShipName = stringOrNull(metadata?.ShipName);
  const bodyName = stringOrNull(body.Name);
  const vesselName = cleanAisString(bodyName ?? metadataShipName ?? staticData?.vesselName ?? null);
  const vesselType = staticData?.vesselType ?? formatAisTypeCode(typeCode);
  const observedAt = parseAisStreamTime(metadata?.time_utc) ?? context.receivedAt;

  return {
    kind: "position",
    observation: {
      mmsi,
      vesselName,
      vesselType,
      vesselClass: classifyAisVesselType(typeCode, vesselType),
      latitude,
      longitude,
      courseDegrees: normalizeCourse(finiteNumber(body.Cog)),
      speedKnots: normalizeSpeed(finiteNumber(body.Sog)),
      headingDegrees: normalizeHeading(finiteNumber(body.TrueHeading)),
      observedAt: observedAt.toISOString(),
      receivedAt: context.receivedAt.toISOString(),
      source: "aisstream",
    },
  };
}

function normalizeStaticMessage(
  input: Record<string, unknown>,
  messageType: "ShipStaticData" | "StaticDataReport",
): AisStreamNormalizedMessage {
  const body = getMessageBody(input, messageType);
  if (body === null) {
    return { kind: "ignored", reason: "missing_static_body" };
  }

  const metadata = getMetadata(input);
  const mmsi = numberOrString(body.UserID) ?? numberOrString(metadata?.MMSI);
  if (mmsi === null) {
    return { kind: "ignored", reason: "missing_static_mmsi" };
  }

  const vesselTypeCode = finiteNumber(body.Type);
  const vesselType = formatAisTypeCode(vesselTypeCode);

  return {
    kind: "static",
    staticData: {
      mmsi,
      vesselName: cleanAisString(stringOrNull(body.Name) ?? stringOrNull(metadata?.ShipName)),
      vesselTypeCode,
      vesselType,
    },
  };
}

function getMessageBody(input: Record<string, unknown>, messageType: string): Record<string, unknown> | null {
  if (!isRecord(input.Message)) {
    return null;
  }

  const body = input.Message[messageType];
  return isRecord(body) ? body : null;
}

function getMetadata(input: Record<string, unknown>): Record<string, unknown> | null {
  if (isRecord(input.MetaData)) {
    return input.MetaData;
  }

  return isRecord(input.Metadata) ? input.Metadata : null;
}

function isPositionMessageType(messageType: string): messageType is (typeof aisStreamPositionMessageTypes)[number] {
  return aisStreamPositionMessageTypes.includes(messageType as (typeof aisStreamPositionMessageTypes)[number]);
}

function latestObservationByMmsi(
  observations: readonly HormuzVesselObservation[],
): HormuzVesselObservation[] {
  const latest = new Map<string, HormuzVesselObservation>();

  for (const observation of observations) {
    const current = latest.get(observation.mmsi);
    if (current === undefined || observation.observedAt > current.observedAt) {
      latest.set(observation.mmsi, observation);
    }
  }

  return [...latest.values()].sort((left, right) => left.mmsi.localeCompare(right.mmsi));
}

function freshnessForObservedAt(observedAt: string | null, receivedAt: Date): HormuzLiveSnapshot["freshness"] {
  if (observedAt === null) {
    return "missing";
  }

  const ageMs = receivedAt.getTime() - new Date(observedAt).getTime();
  if (ageMs <= 3 * 60 * 1000) {
    return "fresh";
  }

  if (ageMs <= 15 * 60 * 1000) {
    return "delayed";
  }

  return "stale";
}

function maxIsoDate(values: readonly string[]): string | null {
  return values.reduce<string | null>((latest, value) => {
    if (latest === null || value > latest) {
      return value;
    }

    return latest;
  }, null);
}

function parseAisStreamTime(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim().length === 0) {
    return null;
  }

  const normalized = value.trim().replace(" +0000 UTC", "Z").replace(" ", "T");
  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  return value;
}

function numberOrString(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }

  return null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function cleanAisString(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const cleaned = value.replace(/@+$/g, "").trim();
  return cleaned.length === 0 ? null : cleaned;
}

function normalizeCourse(value: number | null): number | null {
  if (value === null || value < 0 || value > 360) {
    return null;
  }

  return value;
}

function normalizeSpeed(value: number | null): number | null {
  if (value === null || value < 0 || value > 80) {
    return null;
  }

  return value;
}

function normalizeHeading(value: number | null): number | null {
  if (value === null || value < 0 || value > 359) {
    return null;
  }

  return value;
}

function formatAisTypeCode(typeCode: number | null): string | null {
  if (typeCode === null) {
    return null;
  }

  if (typeCode >= 80 && typeCode <= 89) {
    return "Tanker";
  }

  if (typeCode >= 70 && typeCode <= 79) {
    return "Cargo";
  }

  return `AIS type ${typeCode}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
