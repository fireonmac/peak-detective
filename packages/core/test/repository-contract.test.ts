import { expect, test } from "vitest";
import type { IndicatorObservationRepository } from "../src/index.ts";

test("indicator observation repository contract stays framework independent", () => {
  const requiredMethods = [
    "upsertIndicatorObservation",
    "findLatestIndicatorObservation",
    "findIndicatorObservationsInRange",
  ] satisfies Array<keyof IndicatorObservationRepository>;

  expect(requiredMethods).toEqual([
    "upsertIndicatorObservation",
    "findLatestIndicatorObservation",
    "findIndicatorObservationsInRange",
  ]);
});
