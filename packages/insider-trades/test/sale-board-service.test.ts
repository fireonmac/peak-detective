import { expect, test } from "vitest";
import {
  FixtureInsiderTradeFilingProvider,
  createInsiderSaleBoardService,
} from "../src/index.ts";

test("insider sale board service exposes all Form 4 transactions as board rows", async () => {
  const service = createInsiderSaleBoardService(new FixtureInsiderTradeFilingProvider(), {
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    id: "insider-sale-board",
    status: "fresh",
    statusLabel: "SEC 연결됨",
    sourceLabel: "SEC Form 4 · 내부자 매수·매도 표시 · 매매 신호 아님",
    failureMessage: null,
  });
  expect(board.rows).toHaveLength(4);
  expect(board.rows[0]).toMatchObject({
    direction: "purchase",
    issuerSymbol: "NVDA",
    issuerName: "NVIDIA CORP",
    ownerName: "Example Officer",
    ownerRole: "Chief Example Officer",
    transactionCategory: "purchase_evidence",
    excludedReason: null,
    transactionCode: "P",
    amount: "10657.50",
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
  });
  expect(board.rows[1]).toMatchObject({
    direction: "purchase",
    issuerSymbol: "NVDA",
    transactionCategory: "excluded",
    excludedReason: "option_exercise",
    transactionCode: "M",
    amount: "10000.00",
  });
  expect(board.rows[2]).toMatchObject({
    direction: "sale",
    transactionCategory: "eligible_sale",
    excludedReason: null,
    transactionCode: "S",
    amount: "174300.00",
    plannedStatus: "yes",
  });
  expect(board.rows[3]).toMatchObject({
    direction: "sale",
    transactionCategory: "excluded",
    excludedReason: "tax_withholding",
    transactionCode: "F",
    amount: "14525.00",
  });
  expect(board.summary).toEqual({
    displayedTransactions: 4,
    excludedReasons: [
      { reason: "option_exercise", count: 1 },
      { reason: "tax_withholding", count: 1 },
    ],
    excludedTransactions: 2,
    filingsScanned: 1,
    transactionsScanned: 4,
  });
});

test("insider sale board service reports provider failures without throwing", async () => {
  const service = createInsiderSaleBoardService(
    {
      async listOwnershipXmlFilings() {
        throw new Error("SEC unavailable");
      },
    },
    {
      now: () => new Date("2026-06-25T00:00:00.000Z"),
    },
  );

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    status: "failed",
    statusLabel: "SEC 확인 실패",
    failureMessage: "SEC unavailable",
    rows: [],
  });
});
