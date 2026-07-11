import {
  createStoredInsiderSaleBoardService,
  openDartElestockSource,
} from "@peak-detective/insider-trades";
import type { ThemeTab } from "./config.ts";

const testObservedAt = new Date("2026-07-05T00:00:00.000Z");

type StoredBoardRepository = Parameters<typeof createStoredInsiderSaleBoardService>[0];
type InsiderTransactionQuery = Parameters<StoredBoardRepository["findInsiderTransactionsWithFilings"]>[0];
type InsiderTransactionWithFiling = Awaited<ReturnType<StoredBoardRepository["findInsiderTransactionsWithFilings"]>>[number];
type InsiderTransaction = InsiderTransactionWithFiling["transaction"];
type SourceFiling = InsiderTransactionWithFiling["filing"];
type SourceFilingWithTransactions = Awaited<ReturnType<StoredBoardRepository["upsertSourceFilingWithTransactions"]>>;

class InMemoryInsiderTransactionRepository implements StoredBoardRepository {
  constructor(private readonly rows: InsiderTransactionWithFiling[]) {}

  async upsertSourceFilingWithTransactions(): Promise<SourceFilingWithTransactions> {
    throw new Error("Test fixture repository is read-only.");
  }

  async findSourceFiling(): Promise<SourceFiling | null> {
    return null;
  }

  async findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    return (await this.findInsiderTransactionsWithFilings(query)).map((row) => row.transaction);
  }

  async findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    return this.rows.filter(
      (row) =>
        row.filing.issuerCik === query.issuerCik &&
        row.transaction.transactionDate >= query.from &&
        row.transaction.transactionDate <= query.to &&
        (query.source === undefined || row.filing.source === query.source) &&
        (query.categories === undefined || query.categories.includes(row.transaction.category)),
    );
  }
}

const repository = new InMemoryInsiderTransactionRepository([
  row({
    filing: sourceFiling({
      id: "dart-samsung-1",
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
      id: "dart-samsung-transaction-1",
      sourceFilingId: "dart-samsung-1",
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
      postTransactionShares: "10000.00000000",
      plannedStatus: "unknown",
      category: "eligible_sale",
      metadata: {
        ownerRole: "대표이사",
      },
    }),
  }),
  row({
    filing: sourceFiling({
      id: "dart-hynix-1",
      source: openDartElestockSource,
      issuerCik: "00164779",
      accessionNumber: "20260705000002",
      formType: "DART_ELESTOCK",
      filedAt: new Date("2026-07-03T00:00:00.000Z"),
      receivedAt: new Date("2026-07-05T00:00:00.000Z"),
      sourceUrl: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260705000002",
      metadata: {
        issuerName: "SK하이닉스",
        issuerTradingSymbol: "000660",
      },
    }),
    transaction: transaction({
      id: "dart-hynix-transaction-1",
      sourceFilingId: "dart-hynix-1",
      transactionId: "20260705000002:1:change",
      reportingOwnerCik: null,
      reportingOwnerName: "김하이닉",
      reportingOwnerRelationship: {
        isDirector: true,
        isOfficer: true,
        isTenPercentOwner: false,
        isOther: false,
        officerTitle: "사장",
        otherText: "등기임원",
      },
      securityTitle: "특정증권등",
      transactionDate: new Date("2026-07-03T00:00:00.000Z"),
      transactionCode: "DART_INCREASE",
      acquiredDisposedCode: "A",
      shares: "300.00000000",
      pricePerShare: null,
      postTransactionShares: "5000.00000000",
      plannedStatus: "unknown",
      category: "purchase_evidence",
      metadata: {
        ownerRole: "사장",
      },
    }),
  }),
  row({
    transaction: transaction({
      id: "sec-nvda-sale",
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
      id: "sec-nvda-tax",
      transactionId: "owner:2026-06-21:F:1",
      transactionCode: "F",
      acquiredDisposedCode: "D",
      category: "excluded",
      excludedReason: "tax_withholding",
      plannedStatus: "unknown",
      shares: "100.00000000",
      pricePerShare: "145.25000000",
    }),
  }),
  row({
    transaction: transaction({
      id: "sec-nvda-purchase",
      transactionId: "owner:2026-06-22:P:2",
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
      id: "sec-nvda-option",
      transactionId: "owner:2026-06-22:M:3",
      transactionCode: "M",
      acquiredDisposedCode: "A",
      category: "excluded",
      excludedReason: "option_exercise",
      plannedStatus: "unknown",
      shares: "500.00000000",
      pricePerShare: "20.00000000",
      transactionDate: new Date("2026-06-22T00:00:00.000Z"),
      securityTitle: "Stock Option",
    }),
  }),
  row({
    filing: sourceFiling({
      id: "sec-xom-filing-1",
      issuerCik: "0000034088",
      accessionNumber: "0000034088-26-000052",
      filedAt: new Date("2026-03-17T00:00:00.000Z"),
      receivedAt: new Date("2026-03-17T21:05:00.000Z"),
      sourceUrl:
        "https://www.sec.gov/Archives/edgar/data/34088/000003408826000052/form4.xml",
      metadata: {
        issuerName: "EXXON MOBIL CORP",
        issuerTradingSymbol: "XOM",
      },
    }),
    transaction: transaction({
      id: "sec-xom-sale",
      sourceFilingId: "sec-xom-filing-1",
      transactionId: "owner:2026-03-16:S:0",
      transactionDate: new Date("2026-03-16T00:00:00.000Z"),
      reportingOwnerName: "Talley Darrin L",
      reportingOwnerRelationship: {
        isDirector: false,
        isOfficer: true,
        isTenPercentOwner: false,
        isOther: false,
        officerTitle: "VP - Upstream",
        otherText: null,
      },
      transactionCode: "S",
      acquiredDisposedCode: "D",
      category: "eligible_sale",
      plannedStatus: "unknown",
      shares: "1080.00000000",
      pricePerShare: "155.49500000",
    }),
  }),
]);

export function createTestInsiderBoardService(theme: ThemeTab) {
  return createStoredInsiderSaleBoardService(repository, {
    issuers: theme.issuers,
    maxRows: 50,
    now: () => testObservedAt,
    windowDays: 365,
    ...(theme.source === "dart"
      ? {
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
        }
      : {}),
  });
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
    id: "sec-nvda-filing-1",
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
    id: "sec-nvda-transaction-1",
    sourceFilingId: "sec-nvda-filing-1",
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
