import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { collectAisStreamSnapshot } from "../job-handlers/hormuz-live/aisstream-provider.js";

loadEnvFile(".env.dev");

const apiKey = process.env.AISSTREAM_API_KEY;
if (apiKey === undefined || apiKey.trim().length === 0) {
  console.error(JSON.stringify({
    service: "hormuz-live:smoke-aisstream",
    status: "failed",
    reason: "AISSTREAM_API_KEY is required",
  }, null, 2));
  process.exit(1);
}

const durationSeconds = parsePositiveInteger(
  process.env.HORMUZ_AIS_SMOKE_DURATION_SECONDS ?? process.argv[2] ?? "60",
  "HORMUZ_AIS_SMOKE_DURATION_SECONDS",
);

try {
  const startedAt = new Date();
  const snapshot = await collectAisStreamSnapshot({
    apiKey,
    receivedAt: startedAt,
    boundingBox: parseBoundingBox(process.env.HORMUZ_AIS_BBOX),
    collectionDurationMs: durationSeconds * 1000,
  });
  const status = snapshot.vessels.length > 0 ? "succeeded" : "empty";

  console.log(JSON.stringify({
    service: "hormuz-live:smoke-aisstream",
    status,
    durationSeconds,
    provider: snapshot.source.provider,
    freshness: snapshot.freshness,
    observedAt: snapshot.observedAt,
    receivedAt: snapshot.receivedAt,
    vesselCount: snapshot.summary.vesselCount,
    tankerCount: snapshot.summary.tankerCount,
    slowOrStoppedCount: snapshot.summary.slowOrStoppedCount,
    averageSpeedKnots: snapshot.summary.averageSpeedKnots,
    sourceMessage: snapshot.source.message,
  }, null, 2));

  process.exit(status === "succeeded" ? 0 : 2);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify({
    service: "hormuz-live:smoke-aisstream",
    status: "failed",
    durationSeconds,
    reason: message,
  }, null, 2));
  process.exit(1);
}

function loadEnvFile(fileName: string): void {
  const path = findUp(process.cwd(), fileName);
  if (path === null) {
    return;
  }

  if (!existsSync(path)) {
    return;
  }

  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    const index = trimmed.indexOf("=");
    if (index === -1) {
      continue;
    }

    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    process.env[key] ??= value;
  }
}

function findUp(start: string, fileName: string): string | null {
  let current = start;

  while (true) {
    const candidate = join(current, fileName);
    if (existsSync(candidate)) {
      return candidate;
    }

    const parent = dirname(current);
    if (parent === current) {
      return null;
    }

    current = parent;
  }
}

function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}

function parseBoundingBox(
  value: string | undefined,
): readonly [readonly [number, number], readonly [number, number]] | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) {
    throw new Error("HORMUZ_AIS_BBOX must be minLat,minLon,maxLat,maxLon.");
  }

  const [minLat, minLon, maxLat, maxLon] = parts;
  if (
    minLat === undefined ||
    minLon === undefined ||
    maxLat === undefined ||
    maxLon === undefined
  ) {
    throw new Error("HORMUZ_AIS_BBOX must be minLat,minLon,maxLat,maxLon.");
  }

  return [
    [minLat, minLon],
    [maxLat, maxLon],
  ];
}
