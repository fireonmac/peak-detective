import { expect, test, vi } from "vitest";
import {
  createMissingMarketStripSnapshot,
  serializeMarketStripSnapshot,
  staleCacheKey,
  type MarketStripCacheReader,
  type MarketStripSnapshot,
} from "@peak-detective/market-baselines";
import { getCachedMarketStripSnapshot } from "./market-strip.ts";
import { createRedisMarketStripCacheReader } from "./market-strip-cache.ts";

test("getCachedMarketStripSnapshot returns missing in tests when no cache reader is injected", async () => {
  const snapshot = await getCachedMarketStripSnapshot({
    now: () => new Date("2026-07-08T12:01:00.000Z"),
  });

  expect(snapshot.items[0]).toMatchObject({
    formattedValue: "--",
    status: "failed",
    message: "시장 지표를 불러오지 못했습니다.",
  });
});

test("getCachedMarketStripSnapshot reads a cached snapshot without warming providers", async () => {
  const cached = createSnapshot("fresh");
  const cacheReader: MarketStripCacheReader = {
    async get() {
      return cached;
    },
  };

  await expect(
    getCachedMarketStripSnapshot({
      cacheReader,
      now: () => new Date("2026-07-08T12:02:00.000Z"),
    }),
  ).resolves.toBe(cached);
});

test("getCachedMarketStripSnapshot returns missing when the cache is empty", async () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

  try {
    const snapshot = await getCachedMarketStripSnapshot({
      cacheReader: {
        async get() {
          return null;
        },
      },
      now: () => new Date("2026-07-08T12:01:00.000Z"),
    });

    expect(snapshot.items[0]).toMatchObject({
      formattedValue: "--",
      status: "failed",
      message: "시장 지표를 불러오지 못했습니다.",
    });
    expect(consoleError).toHaveBeenCalledWith(
      "[market-strip] market strip cache is empty; run the warmer before rendering live values",
    );
  } finally {
    consoleError.mockRestore();
  }
});

test("getCachedMarketStripSnapshot returns missing when Redis read fails", async () => {
  const error = new Error("redis unavailable");
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

  try {
    const snapshot = await getCachedMarketStripSnapshot({
      cacheReader: {
        async get() {
          throw error;
        },
      },
      now: () => new Date("2026-07-08T12:01:00.000Z"),
    });

    expect(snapshot.items[0]).toMatchObject({
      formattedValue: "--",
      status: "failed",
      message: "시장 지표를 불러오지 못했습니다.",
    });
    expect(consoleError).toHaveBeenCalledWith("[market-strip] failed to read market strip cache", error);
  } finally {
    consoleError.mockRestore();
  }
});

test("createRedisMarketStripCacheReader reads stale cache when fresh cache is absent", async () => {
  const snapshot = createSnapshot("fresh");
  const get = vi.fn(async (key: string) =>
    key === staleCacheKey("market-strip:test") ? serializeMarketStripSnapshot(snapshot) : null,
  );
  const reader = createRedisMarketStripCacheReader({
    url: "redis://localhost:56379",
    createClientFn: () =>
      ({
        isOpen: true,
        connect: vi.fn(),
        get,
        on: vi.fn(),
      }) as never,
  });

  const cached = await reader.get("market-strip:test", new Date("2026-07-08T12:02:00.000Z"));

  expect(get).toHaveBeenCalledWith("market-strip:test");
  expect(get).toHaveBeenCalledWith(staleCacheKey("market-strip:test"));
  expect(cached?.items[0]).toMatchObject({
    status: "delayed",
    message: "마지막 정상 cache 값을 표시합니다.",
  });
});

function createSnapshot(status: "fresh" | "delayed"): MarketStripSnapshot {
  const snapshot = createMissingMarketStripSnapshot(
    new Date("2026-07-08T12:01:00.000Z"),
    "test snapshot",
  );

  return {
    ...snapshot,
    items: snapshot.items.map((item) => ({
      ...item,
      value: item.id === "usd-krw" ? 1370 : item.value,
      formattedValue: item.id === "usd-krw" ? "1,370" : item.formattedValue,
      status,
      message: null,
    })),
  };
}
