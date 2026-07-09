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
  createStoredInsiderSaleBoardService,
  openDartElestockSource,
} from "../src/index.ts";

test("stored insider sale board service maps DB rows to board rows", async () => {
  const repository = new InMemoryInsiderTransactionRepository([
    row({
      transaction: transaction({
        transactionId: "owner:2026-06-21:S:0",
        transactionCode: "S",
        acquiredDisposedCode: "D",
        category: "eligible_sale",
        plannedStatus: "yes",
        shares: "1200.00000000",
        pricePerShare: "145.25000000",
      }),
    }),
    row({
      transaction: transaction({
        id: "purchase-1",
        transactionId: "owner:2026-06-22:P:1",
        transactionCode: "P",
        acquiredDisposedCode: "A",
        category: "purchase_evidence",
        plannedStatus: "unknown",
        shares: "75.00000000",
        pricePerShare: "142.10000000",
        transactionDate: new Date("2026-06-22T00:00:00.000Z"),
      }),
    }),
    row({
      transaction: transaction({
        id: "tax-1",
        transactionId: "owner:2026-06-21:F:2",
        transactionCode: "F",
        acquiredDisposedCode: "D",
        category: "excluded",
        excludedReason: "tax_withholding",
        plannedStatus: "unknown",
        shares: "100.00000000",
        pricePerShare: "145.25000000",
      }),
    }),
  ]);
  const service = createStoredInsiderSaleBoardService(repository, {
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    id: "insider-sale-board",
    status: "fresh",
    statusLabel: "저장 DB 조회됨",
    sourceLabel: "SEC Form 4 · 저장 DB 조회 · 투자 판단 아님",
    failureMessage: null,
  });
  expect(board.rows).toHaveLength(3);
  expect(board.rows[0]).toMatchObject({
    direction: "purchase",
    issuerSymbol: "NVDA",
    issuerName: "NVIDIA CORP",
    ownerName: "Example Officer",
    ownerRole: "Chief Example Officer",
    transactionCategory: "purchase_evidence",
    transactionCode: "P",
    amount: "10657.50",
    accessionNumber: "0001045810-26-000123",
  });
  expect(board.rows[1]).toMatchObject({
    direction: "sale",
    transactionCategory: "eligible_sale",
    transactionCode: "S",
    amount: "174300.00",
    plannedStatus: "yes",
  });
  expect(board.rows[2]).toMatchObject({
    direction: "sale",
    transactionCategory: "excluded",
    excludedReason: "tax_withholding",
    transactionCode: "F",
    amount: "14525.00",
  });
  expect(board.summary).toEqual({
    displayedTransactions: 3,
    excludedReasons: [{ reason: "tax_withholding", count: 1 }],
    excludedTransactions: 1,
    filingsScanned: 1,
    transactionsScanned: 3,
  });
});

test("stored insider sale board service reads OpenDART rows by source", async () => {
  const repository = new InMemoryInsiderTransactionRepository([
    row({
      filing: sourceFiling({
        source: openDartElestockSource,
        issuerCik: "00126380",
        accessionNumber: "20260705000001",
        formType: "DART_ELESTOCK",
        filedAt: new Date("2026-07-04T00:00:00.000Z"),
        receivedAt: new Date("2026-07-05T00:00:00.000Z"),
        sourceUrl: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260705000001",
        metadata: {
          issuerName: "삼성전자",
          issuerTradingSymbol: "005930",
        },
      }),
      transaction: transaction({
        transactionId: "20260705000001:1:change",
        reportingOwnerCik: null,
        reportingOwnerName: "홍길동",
        reportingOwnerRelationship: {
          isDirector: true,
          isOfficer: true,
          isTenPercentOwner: false,
          isOther: false,
          officerTitle: "대표이사",
          otherText: "등기임원",
        },
        securityTitle: "특정증권등",
        transactionDate: new Date("2026-07-04T00:00:00.000Z"),
        transactionCode: "DART_DECREASE",
        acquiredDisposedCode: "D",
        shares: "1200.00000000",
        pricePerShare: null,
        category: "eligible_sale",
        metadata: {
          ownerRole: "대표이사",
        },
      }),
    }),
    row({
      filing: sourceFiling({
        source: "sec-edgar",
        issuerCik: "00126380",
        accessionNumber: "not-opendart",
      }),
    }),
  ]);
  const service = createStoredInsiderSaleBoardService(repository, {
    issuers: [{ issuerCik: "00126380", symbol: "005930", displayName: "삼성전자" }],
    now: () => new Date("2026-07-06T00:00:00.000Z"),
    source: openDartElestockSource,
    boardId: "dart-elestock-board",
    statusLabels: {
      fresh: "OpenDART 저장 DB 조회됨",
      missing: "저장 보고 없음",
      failed: "OpenDART 저장 DB 조회 실패",
    },
    sourceLabels: {
      fresh: "OpenDART 임원·주요주주 소유보고 · 저장 DB 조회 · 투자 판단 아님",
      failed: "OpenDART 임원·주요주주 소유보고 · DB 조회 실패 · 투자 판단 아님",
    },
  });

  const board = await service.getInsiderSaleBoard();

  expect(repository.queries[0]).toMatchObject({
    issuerCik: "00126380",
    source: openDartElestockSource,
  });
  expect(board).toMatchObject({
    id: "dart-elestock-board",
    status: "fresh",
    statusLabel: "OpenDART 저장 DB 조회됨",
    sourceLabel: "OpenDART 임원·주요주주 소유보고 · 저장 DB 조회 · 투자 판단 아님",
    failureMessage: null,
  });
  expect(board.rows).toHaveLength(1);
  expect(board.rows[0]).toMatchObject({
    direction: "sale",
    issuerSymbol: "005930",
    issuerName: "삼성전자",
    ownerName: "홍길동",
    ownerRole: "대표이사",
    transactionCategory: "eligible_sale",
    transactionCode: "DART_DECREASE",
    amount: null,
    accessionNumber: "20260705000001",
  });
});

test("stored insider sale board service reports missing rows without fallback", async () => {
  const repository = new InMemoryInsiderTransactionRepository([]);
  const service = createStoredInsiderSaleBoardService(repository, {
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    now: () => new Date("2026-06-25T00:00:00.000Z"),
  });

  const board = await service.getInsiderSaleBoard();

  expect(board).toMatchObject({
    status: "missing",
    statusLabel: "저장 거래 없음",
    failureMessage: null,
    rows: [],
  });
  expect(repository.queries).toHaveLength(1);
});

class InMemoryInsiderTransactionRepository implements InsiderTransactionRepository {
  readonly queries: InsiderTransactionQuery[] = [];

  constructor(private readonly rows: InsiderTransactionWithFiling[]) {}

  async upsertSourceFilingWithTransactions(
    _input: UpsertSourceFilingWithTransactionsInput,
  ): Promise<SourceFilingWithTransactions> {
    throw new Error("Not needed in stored board service tests");
  }

  async findSourceFiling(_source: string, _accessionNumber: string): Promise<SourceFiling | null> {
    return null;
  }

  async findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    return (await this.findInsiderTransactionsWithFilings(query)).map((candidate) => candidate.transaction);
  }

  async findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    this.queries.push(query);
    return this.rows.filter(
      (candidate) =>
        candidate.filing.issuerCik === query.issuerCik &&
        candidate.transaction.transactionDate >= query.from &&
        candidate.transaction.transactionDate <= query.to &&
        (query.source === undefined || candidate.filing.source === query.source) &&
        (query.categories === undefined ||
          query.categories.includes(candidate.transaction.category)),
    );
  }
}

function row(
  overrides: Partial<InsiderTransactionWithFiling> = {},
): InsiderTransactionWithFiling {
  const filing = overrides.filing ?? sourceFiling();

  return {
    filing,
    transaction: {
      ...transaction({ sourceFilingId: filing.id }),
      ...overrides.transaction,
    },
  };
}

function sourceFiling(overrides: Partial<SourceFiling> = {}): SourceFiling {
  return {
    id: "filing-1",
    source: "sec-edgar",
    issuerCik: "0001045810",
    accessionNumber: "0001045810-26-000123",
    formType: "4",
    filedAt: new Date("2026-06-21T00:00:00.000Z"),
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
    sourceHash: "sha256:fixture",
    amendedAccessionNumber: null,
    isLatest: true,
    parseStatus: "parsed",
    parseError: null,
    metadata: {
      issuerName: "NVIDIA CORP",
      issuerTradingSymbol: "NVDA",
    },
    ...overrides,
  };
}

function transaction(overrides: Partial<InsiderTransaction> = {}): InsiderTransaction {
  return {
    id: "transaction-1",
    sourceFilingId: "filing-1",
    transactionId: "owner:2026-06-21:S:0",
    reportingOwnerCik: "0001771340",
    reportingOwnerName: "Example Officer",
    reportingOwnerRelationship: {
      isDirector: false,
      isOfficer: true,
      isTenPercentOwner: false,
      isOther: false,
      officerTitle: "Chief Example Officer",
      otherText: null,
    },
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
