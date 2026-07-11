import { describe, expect, it } from "vitest";
import {
  createFixtureHormuzLiveSnapshot,
  hormuzLiveSnapshotSchema,
  summarizeHormuzVessels,
} from "../src/index.ts";

describe("createFixtureHormuzLiveSnapshot", () => {
  it("creates a contract-valid fixture snapshot", () => {
    const snapshot = createFixtureHormuzLiveSnapshot(new Date("2026-07-11T12:31:30.000Z"));

    expect(() => hormuzLiveSnapshotSchema.parse(snapshot)).not.toThrow();
    expect(snapshot.summary).toEqual(summarizeHormuzVessels(snapshot.vessels));
    expect(snapshot.source.provider).toBe("fixture");
  });
});
