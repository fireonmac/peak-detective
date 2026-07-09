import { expect, test } from "vitest";
import type {
  IndicatorObservationRepository,
  InsiderTransactionRepository,
} from "../src/index.ts";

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

test("insider transaction repository contract stays framework independent", () => {
  const requiredMethods = [
    "upsertSourceFilingWithTransactions",
    "findSourceFiling",
    "findInsiderTransactions",
    "findInsiderTransactionsWithFilings",
  ] satisfies Array<keyof InsiderTransactionRepository>;

  expect(requiredMethods).toEqual([
    "upsertSourceFilingWithTransactions",
    "findSourceFiling",
    "findInsiderTransactions",
    "findInsiderTransactionsWithFilings",
  ]);
});
