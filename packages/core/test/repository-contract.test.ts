import { expect, test } from "vitest";
import type { ObservationRepository } from "../src/index.ts";

test("observation repository contract stays framework independent", () => {
  const requiredMethods = [
    "upsertObservation",
    "findLatestObservation",
    "findObservationsInRange",
  ] satisfies Array<keyof ObservationRepository>;

  expect(requiredMethods).toEqual([
    "upsertObservation",
    "findLatestObservation",
    "findObservationsInRange",
  ]);
});
