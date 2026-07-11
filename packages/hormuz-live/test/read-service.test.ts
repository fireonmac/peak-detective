import { expect, test, vi } from "vitest";
import { createFixtureHormuzLiveSnapshot } from "../src/fixture.ts";
import { createHormuzLiveReadService } from "../src/read-service.ts";

test("returns cached Hormuz snapshots without creating fixture fallback", async () => {
  const cached = createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:43:00.000Z"));
  const service = createHormuzLiveReadService({
    async get() {
      return cached;
    },
  });

  await expect(service.getCachedHormuzLiveSnapshot()).resolves.toBe(cached);
});

test("returns missing state when cache is empty", async () => {
  const onCacheMiss = vi.fn();
  const service = createHormuzLiveReadService(
    {
      async get() {
        return null;
      },
    },
    {
      missingMessage: "cache required",
      onCacheMiss,
    },
  );

  const snapshot = await service.getCachedHormuzLiveSnapshot({
    now: () => new Date("2026-07-11T12:43:00.000Z"),
  });

  expect(snapshot).toMatchObject({
    freshness: "missing",
    vessels: [],
    source: {
      provider: "disabled",
      message: "cache required",
    },
  });
  expect(onCacheMiss).toHaveBeenCalledOnce();
});

test("returns missing state when cache read fails", async () => {
  const error = new Error("redis unavailable");
  const onCacheError = vi.fn();
  const service = createHormuzLiveReadService(
    {
      async get() {
        throw error;
      },
    },
    {
      onCacheError,
    },
  );

  const snapshot = await service.getCachedHormuzLiveSnapshot({
    now: () => new Date("2026-07-11T12:43:00.000Z"),
  });

  expect(snapshot.freshness).toBe("missing");
  expect(onCacheError).toHaveBeenCalledWith(error);
});
