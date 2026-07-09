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

if (redisUrl === undefined || redisUrl.trim().length === 0) {
  console.error("MARKET_STRIP_CACHE_URL or REDIS_URL is required.");
  process.exitCode = 1;
} else {
  const cacheWriter = createRedisMarketStripCacheWriter({ url: redisUrl });

  try {
    const summary = await warmMarketStrip({
      cacheWriter,
      cacheKey: process.env.MARKET_STRIP_CACHE_KEY ?? defaultMarketStripCacheKey,
    });

    console.log(JSON.stringify({
      status: summary.status,
      cached: summary.cached,
      itemCount: summary.itemCount,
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
