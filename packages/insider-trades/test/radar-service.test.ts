import type {
  InsiderTransaction,
  InsiderTransactionQuery,
  InsiderTransactionRepository,
  InsiderTransactionWithFiling,
  SourceFiling,
  SourceFilingWithTransactions,
  UpsertSourceFilingWithTransactionsInput,
} from "@peak-detective/core";
import { expect, test } from "vitest";
import {
  createInsiderTradeRadarService,
  createMissingInsiderTradeRadarCard,
} from "../src/index.ts";

test("insider trade radar service summarizes eligible sales and counter evidence", async () => {
  const repository = new InMemoryInsiderTransactionRepository([
    transaction({
      id: "sale-1",
      category: "eligible_sale",
      plannedStatus: "yes",
      shares: "1200.00000000",
      pricePerShare: "145.25000000",
      transactionCode: "S",
      reportingOwnerName: "Example Officer",
    }),
    transaction({
      id: "purchase-1",
      category: "purchase_evidence",
      plannedStatus: "unknown",
      shares: "75.00000000",
      pricePerShare: "142.10000000",
      transactionCode: "P",
    }),
    transaction({
      id: "tax-1",
      category: "excluded",
      plannedStatus: "unknown",
      transactionCode: "F",
      excludedReason: "tax_withholding",
    }),
  ]);

  const service = createInsiderTradeRadarService(repository, {
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });
  const radar = await service.getInsiderTradeRadar();

  expect(radar).toMatchObject({
    title: "내부자는 탈출 중인가?",
    status: "watch",
    statusLabel: "혼재",
    eligibleSaleCount: 1,
    eligibleSaleAmount: "174300.00",
    plannedSaleCount: 1,
    purchaseEvidenceCount: 1,
    excludedTransactionCount: 1,
    summary: "NVDA · 최근 30일 적격 매도 1건 · $174,300",
    counterEvidence: "예정 거래 1건 · 내부자 매수 1건 · 제외 거래 1건",
  });
  expect(radar.transactions).toHaveLength(1);
  expect(radar.transactions[0]).toMatchObject({
    ownerName: "Example Officer",
    amount: "174300.00",
    transactionCode: "S",
  });
});

test("insider trade radar service distinguishes no new filings from DB failure", async () => {
  const emptyService = createInsiderTradeRadarService(
    new InMemoryInsiderTransactionRepository([]),
    {
      now: () => new Date("2026-06-25T00:00:00.000Z"),
    },
  );
  const emptyRadar = await emptyService.getInsiderTradeRadar();
  const failedRadar = createMissingInsiderTradeRadarCard("DB 연결 실패", {
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });

  expect(emptyRadar).toMatchObject({
    status: "missing",
    statusLabel: "새 신고 없음",
    summary: "NVDA · 최근 30일 적격 매도 없음",
  });
  expect(failedRadar).toMatchObject({
    status: "failed",
    statusLabel: "확인 실패",
    summary: "DB 연결 실패",
  });
});

class InMemoryInsiderTransactionRepository implements InsiderTransactionRepository {
  constructor(private readonly transactions: InsiderTransaction[]) {}

  async upsertSourceFilingWithTransactions(
    _input: UpsertSourceFilingWithTransactionsInput,
  ): Promise<SourceFilingWithTransactions> {
    throw new Error("Not needed in radar service tests");
  }

  async findSourceFiling(_source: string, _accessionNumber: string): Promise<SourceFiling | null> {
    return null;
  }

  async findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    return this.transactions.filter(
      (candidate) =>
        candidate.transactionDate >= query.from &&
        candidate.transactionDate <= query.to &&
        (query.categories === undefined || query.categories.includes(candidate.category)),
    );
  }

  async findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    return (await this.findInsiderTransactions(query)).map((candidate) => ({
      filing: sourceFiling(candidate.sourceFilingId),
      transaction: candidate,
    }));
  }
}

function sourceFiling(id: string): SourceFiling {
  return {
    id,
    source: "sec-edgar",
    issuerCik: "0001045810",
    accessionNumber: "0001045810-26-000123",
    formType: "4",
    filedAt: new Date("2026-06-21T00:00:00.000Z"),
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
    sourceHash: null,
    amendedAccessionNumber: null,
    isLatest: true,
    parseStatus: "parsed",
    parseError: null,
    metadata: {
      issuerName: "NVIDIA CORP",
      issuerTradingSymbol: "NVDA",
    },
  };
}

function transaction(overrides: Partial<InsiderTransaction> = {}): InsiderTransaction {
  return {
    id: "transaction-1",
    sourceFilingId: "filing-1",
    transactionId: "owner:2026-06-21:S:0",
    reportingOwnerCik: "0001771340",
    reportingOwnerName: null,
    reportingOwnerRelationship: null,
    securityTitle: "Common Stock",
    transactionDate: new Date("2026-06-21T00:00:00.000Z"),
    transactionCode: "S",
    acquiredDisposedCode: "D",
    shares: "1200.00000000",
    pricePerShare: "145.25000000",
    postTransactionShares: "50000.00000000",
    directOrIndirectOwnership: "D",
    plannedStatus: "yes",
    category: "eligible_sale",
    excludedReason: null,
    footnoteIds: [],
    footnoteTexts: [],
    metadata: {},
    ...overrides,
  };
}
