import { createFixtureHormuzLiveSnapshot, type HormuzLiveSnapshotCacheReader } from "@peak-detective/hormuz-live";
import { expect, test, vi } from "vitest";
import { getHormuzLiveSnapshot } from "./data.ts";

test("getHormuzLiveSnapshot returns missing in tests when no cache reader is injected", async () => {
  const snapshot = await getHormuzLiveSnapshot({
    now: () => new Date("2026-07-11T12:43:00.000Z"),
  });

  expect(snapshot).toMatchObject({
    freshness: "missing",
    vessels: [],
    source: {
      provider: "disabled",
      message: "호르무즈 실시간 AIS snapshot이 아직 준비되지 않았습니다.",
    },
  });
});

test("getHormuzLiveSnapshot reads cached snapshots without warming providers", async () => {
  const cached = createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:43:00.000Z"));
  const cacheReader: HormuzLiveSnapshotCacheReader = {
    async get() {
      return cached;
    },
  };

  await expect(getHormuzLiveSnapshot({ cacheReader })).resolves.toBe(cached);
});

test("getHormuzLiveSnapshot returns missing when cache read fails", async () => {
  const error = new Error("redis unavailable");
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

  try {
    const snapshot = await getHormuzLiveSnapshot({
      cacheReader: {
        async get() {
          throw error;
        },
      },
      now: () => new Date("2026-07-11T12:43:00.000Z"),
    });

    expect(snapshot.freshness).toBe("missing");
    expect(consoleError).toHaveBeenCalledWith("[hormuz-live] failed to read latest snapshot cache", error);
  } finally {
    consoleError.mockRestore();
  }
});
