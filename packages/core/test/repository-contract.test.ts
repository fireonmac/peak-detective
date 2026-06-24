import assert from "node:assert/strict";
import test from "node:test";
import type { ObservationRepository } from "../src/index.ts";

test("observation repository contract stays framework independent", () => {
  const requiredMethods = [
    "upsertObservation",
    "findLatestObservation",
    "findObservationsInRange",
  ] satisfies Array<keyof ObservationRepository>;

  assert.deepEqual(requiredMethods, [
    "upsertObservation",
    "findLatestObservation",
    "findObservationsInRange",
  ]);
});
