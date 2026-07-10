import {
  createRedisMarketStripCacheWriter,
  defaultMarketStripCacheKey,
  warmMarketStrip,
} from "../job-handlers/market-strip/warm-market-strip.js";

const defaultLocalMarketStripCacheUrl = "redis://localhost:56379";
const redisUrl =
  process.env.MARKET_STRIP_CACHE_URL ??
  process.env.REDIS_URL ??
  (process.env.NODE_ENV === "production" ? undefined : defaultLocalMarketStripCacheUrl);
const requestDelayMs = parsePositiveInteger(process.env.MARKET_STRIP_WARM_REQUEST_DELAY_MS ?? "250", "MARKET_STRIP_WARM_REQUEST_DELAY_MS");
const requestTimeoutMs = parsePositiveInteger(process.env.MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS ?? "5000", "MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS");

if (redisUrl === undefined || redisUrl.trim().length === 0) {
  console.error("MARKET_STRIP_CACHE_URL or REDIS_URL is required.");
  process.exitCode = 1;
} else {
  const cacheWriter = createRedisMarketStripCacheWriter({ url: redisUrl });

  try {
    const summary = await warmMarketStrip({
      cacheWriter,
      cacheKey: process.env.MARKET_STRIP_CACHE_KEY ?? defaultMarketStripCacheKey,
      requestDelayMs,
      requestTimeoutMs,
    });

    console.log(JSON.stringify({
      status: summary.status,
      cached: summary.cached,
      itemCount: summary.itemCount,
      requestCount: summary.requestCount,
      valueCount: summary.valueCount,
      failedCount: summary.failedCount,
      receivedAt: summary.snapshot?.receivedAt.toISOString() ?? null,
    }, null, 2));

    if (summary.status === "failed") {
      process.exitCode = 1;
    }
  } finally {
    await cacheWriter.close();
  }
}

function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}
