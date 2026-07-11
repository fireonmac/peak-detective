import {
  aisStreamPositionMessageTypes,
  aisStreamStaticMessageTypes,
  createHormuzLiveSnapshotFromObservations,
  defaultHormuzAisBoundingBox,
  normalizeAisStreamMessage,
  type AisStreamVesselStaticData,
  type HormuzLiveSnapshot,
  type HormuzVesselObservation,
} from "@peak-detective/hormuz-live";
import type { HormuzLiveSnapshotProvider, HormuzLiveSnapshotProviderContext } from "./warm-hormuz-live.js";

export const defaultAisStreamUrl = "wss://stream.aisstream.io/v0/stream";

export interface AisStreamSnapshotProviderOptions {
  apiKey: string;
  url?: string;
  boundingBox?: readonly [readonly [number, number], readonly [number, number]];
  collectionDurationMs?: number;
  maxMessages?: number;
  webSocketFactory?: WebSocketFactory;
}

export type WebSocketFactory = (url: string) => WebSocketLike;

export interface WebSocketLike {
  readyState: number;
  binaryType?: string;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: "open", listener: () => void): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  addEventListener(type: "error", listener: (event: unknown) => void): void;
  addEventListener(type: "close", listener: (event: { code?: number; reason?: string }) => void): void;
}

export class AisStreamSnapshotProvider implements HormuzLiveSnapshotProvider {
  constructor(private readonly options: AisStreamSnapshotProviderOptions) {}

  async getSnapshot(context: HormuzLiveSnapshotProviderContext): Promise<HormuzLiveSnapshot> {
    return collectAisStreamSnapshot({
      ...this.options,
      receivedAt: context.receivedAt,
      signal: context.signal,
    });
  }
}

export async function collectAisStreamSnapshot(options: AisStreamSnapshotProviderOptions & {
  receivedAt: Date;
  signal?: AbortSignal;
}): Promise<HormuzLiveSnapshot> {
  const webSocketFactory = options.webSocketFactory ?? createNativeWebSocket;
  const socket = webSocketFactory(options.url ?? defaultAisStreamUrl);
  socket.binaryType = "arraybuffer";
  const observations: HormuzVesselObservation[] = [];
  const staticDataByMmsi = new Map<string, AisStreamVesselStaticData>();
  const boundingBox = options.boundingBox ?? defaultHormuzAisBoundingBox;
  const collectionDurationMs = options.collectionDurationMs ?? 60_000;
  const maxMessages = options.maxMessages ?? 10_000;

  return new Promise((resolve, reject) => {
    let settled = false;
    let rawMessageCount = 0;
    let staticMessageCount = 0;
    const ignoredReasons = new Map<string, number>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const settle = (result: "resolve" | "reject", value: HormuzLiveSnapshot | Error) => {
      if (settled) {
        return;
      }

      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
      }

      closeQuietly(socket);

      if (result === "resolve") {
        resolve(value as HormuzLiveSnapshot);
      } else {
        reject(value);
      }
    };

    const finish = () => {
      settle("resolve", createHormuzLiveSnapshotFromObservations({
        observations,
        receivedAt: options.receivedAt,
        sourceMessage: [
          `AISStream ${rawMessageCount} messages`,
          `${observations.length} usable observations`,
          `${staticMessageCount} static messages`,
          formatIgnoredReasons(ignoredReasons),
        ].filter((message) => message.length > 0).join(", "),
      }));
    };

    options.signal?.addEventListener("abort", () => {
      settle("reject", new Error("AISStream collection aborted."));
    }, { once: true });

    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({
        APIKey: options.apiKey,
        BoundingBoxes: [boundingBox],
        FilterMessageTypes: [
          ...aisStreamPositionMessageTypes,
          ...aisStreamStaticMessageTypes,
        ],
      }));

      timer = setTimeout(finish, collectionDurationMs);
    });

    socket.addEventListener("message", (event) => {
      void handleMessage(event.data);
    });

    const handleMessage = async (data: unknown) => {
      rawMessageCount += 1;

      const parsed = await parseWebSocketData(data);
      if (parsed instanceof Error) {
        incrementIgnoredReason(ignoredReasons, "parse_error");
        return;
      }

      const normalized = normalizeAisStreamMessage(parsed, {
        receivedAt: options.receivedAt,
        boundingBox,
        staticDataByMmsi,
      });

      if (normalized.kind === "position") {
        observations.push(normalized.observation);
      } else if (normalized.kind === "static") {
        staticMessageCount += 1;
        staticDataByMmsi.set(normalized.staticData.mmsi, normalized.staticData);
      } else if (normalized.kind === "error") {
        settle("reject", new Error(normalized.message));
        return;
      } else {
        incrementIgnoredReason(ignoredReasons, normalized.reason);
      }

      if (rawMessageCount >= maxMessages) {
        finish();
      }
    };

    socket.addEventListener("error", () => {
      settle("reject", new Error("AISStream WebSocket error."));
    });

    socket.addEventListener("close", (event) => {
      if (!settled && observations.length > 0) {
        finish();
        return;
      }

      if (!settled) {
        const reason = event.reason === undefined || event.reason.length === 0
          ? `code ${event.code ?? "unknown"}`
          : event.reason;
        settle("reject", new Error(`AISStream WebSocket closed before observations: ${reason}`));
      }
    });
  });
}

async function parseWebSocketData(data: unknown): Promise<unknown | Error> {
  if (typeof data === "string") {
    return parseJson(data);
  }

  if (data instanceof ArrayBuffer) {
    return parseJson(Buffer.from(data).toString("utf8"));
  }

  if (Buffer.isBuffer(data)) {
    return parseJson(data.toString("utf8"));
  }

  if (isBlobLike(data)) {
    return parseJson(await data.text());
  }

  return new Error("Unsupported AISStream WebSocket data.");
}

function parseJson(value: string): unknown | Error {
  try {
    return JSON.parse(value);
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

function createNativeWebSocket(url: string): WebSocketLike {
  if (typeof WebSocket === "undefined") {
    throw new Error("Global WebSocket is unavailable in this Node.js runtime.");
  }

  return new WebSocket(url) as unknown as WebSocketLike;
}

function closeQuietly(socket: WebSocketLike): void {
  try {
    if (socket.readyState === 0 || socket.readyState === 1) {
      socket.close(1000, "collection complete");
    }
  } catch {
    // Best-effort cleanup after the snapshot promise settles.
  }
}

function incrementIgnoredReason(reasons: Map<string, number>, reason: string): void {
  reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
}

function formatIgnoredReasons(reasons: ReadonlyMap<string, number>): string {
  if (reasons.size === 0) {
    return "";
  }

  const topReasons = [...reasons.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([reason, count]) => `${reason}:${count}`)
    .join("|");

  return `ignored ${topReasons}`;
}

function isBlobLike(value: unknown): value is { text(): Promise<string> } {
  return typeof value === "object" &&
    value !== null &&
    "text" in value &&
    typeof value.text === "function";
}
