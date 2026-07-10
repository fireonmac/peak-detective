import type {
  FinishJobRunInput,
  InsiderTransaction,
  InsiderTransactionQuery,
  InsiderTransactionRepository,
  InsiderTransactionWithFiling,
  JobRun,
  JobRunRepository,
  SourceFiling,
  SourceFilingWithTransactions,
  StartJobRunInput,
  UpsertSourceFilingWithTransactionsInput,
} from "@peak-detective/core";
import type {
  OpenDartElestockProviderClient,
  OpenDartElestockReport,
} from "@peak-detective/insider-trades";
import { expect, test } from "vitest";
import { ingestOpenDartElestock } from "../src/job-handlers/insider-trades/ingest-opendart-elestock.js";

const issuers = [
  { corpCode: "00126380", stockCode: "005930", displayName: "삼성전자" },
  { corpCode: "00164779", stockCode: "000660", displayName: "SK하이닉스" },
];

test("ingestOpenDartElestock stores OpenDART reports and records job metadata", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestOpenDartElestock({
    insiderTransactionRepository,
    jobRunRepository,
    providerClient: new FixtureOpenDartElestockProviderClient(defaultReports()),
    now: () => new Date("2026-07-09T11:00:00.000Z"),
  }, {
    issuers,
    jobKind: "insider-trades:ingest-opendart-elestock",
    scheduledFor: new Date("2026-07-09T11:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "succeeded",
    issuerCount: 2,
    requestCount: 2,
    reportCount: 2,
    processedFilingCount: 2,
    storedTransactionCount: 2,
    failureCount: 0,
  });
  expect(insiderTransactionRepository.filings[0]).toMatchObject({
    source: "opendart-elestock",
    issuerCik: "00126380",
    accessionNumber: "20260705000001",
    formType: "DART_ELESTOCK",
    parseStatus: "parsed",
  });
  expect(insiderTransactionRepository.transactions[0]).toMatchObject({
    reportingOwnerName: "홍길동",
    transactionCode: "DART_DECREASE",
    acquiredDisposedCode: "D",
    category: "eligible_sale",
    shares: "1200.00000000",
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    kind: "insider-trades:ingest-opendart-elestock",
    target: "005930,000660",
    status: "succeeded",
    processedCount: 2,
    metadata: {
      issuerCount: 2,
      requestCount: 2,
      reportCount: 2,
      processedFilingCount: 2,
      storedTransactionCount: 2,
      failureCount: 0,
    },
  });
});

test("ingestOpenDartElestock records failed job when provider fails", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestOpenDartElestock({
    insiderTransactionRepository,
    jobRunRepository,
    providerClient: {
      async fetchElestockReports() {
        return {
          ok: false,
          reason: "missing_api_key",
          message: "OPENDART_API_KEY가 설정되지 않았습니다.",
          requestCount: 0,
        };
      },
    },
    now: () => new Date("2026-07-09T11:00:00.000Z"),
  }, {
    issuers,
  });

  expect(summary).toMatchObject({
    status: "failed",
    requestCount: 0,
    processedFilingCount: 0,
    failure: {
      reason: "missing_api_key",
    },
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "failed",
    processedCount: 0,
    errorSummary: "missing_api_key",
  });
});

test("ingestOpenDartElestock records partial job when an issuer request fails", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestOpenDartElestock({
    insiderTransactionRepository,
    jobRunRepository,
    providerClient: {
      async fetchElestockReports() {
        return {
          ok: true,
          reports: defaultReports().slice(0, 1),
          requestCount: 2,
          failures: [
            {
              issuer: issuers[1]!,
              reason: "provider_error",
              message: "OpenDART 999: 차단",
            },
          ],
        };
      },
    },
    now: () => new Date("2026-07-09T11:00:00.000Z"),
  }, {
    issuers,
  });

  expect(summary).toMatchObject({
    status: "partial",
    requestCount: 2,
    processedFilingCount: 1,
    failureCount: 1,
    providerFailures: [
      {
        issuer: { stockCode: "000660" },
        reason: "provider_error",
      },
    ],
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "partial",
    processedCount: 1,
    errorSummary: "000660:provider_error",
    metadata: {
      providerFailures: [
        {
          issuer: { stockCode: "000660" },
          reason: "provider_error",
        },
      ],
    },
  });
});

class FixtureOpenDartElestockProviderClient implements OpenDartElestockProviderClient {
  constructor(private readonly reports: OpenDartElestockReport[]) {}

  async fetchElestockReports() {
    return {
      ok: true,
      reports: this.reports,
      requestCount: issuers.length,
      failures: [],
    } as const;
  }
}

class InMemoryInsiderTransactionRepository implements InsiderTransactionRepository {
  readonly filings: SourceFiling[] = [];
  readonly transactions: InsiderTransaction[] = [];

  async upsertSourceFilingWithTransactions(
    input: UpsertSourceFilingWithTransactionsInput,
  ): Promise<SourceFilingWithTransactions> {
    let filing = this.filings.find(
      (candidate) =>
        candidate.source === input.filing.source &&
        candidate.accessionNumber === input.filing.accessionNumber,
    );

    if (filing === undefined) {
      filing = {
        id: `filing-${this.filings.length + 1}`,
        ...input.filing,
      };
      this.filings.push(filing);
    } else {
      Object.assign(filing, input.filing);
    }

    const nextTransactions = input.transactions.map((transaction, index) => {
      const existing = this.transactions.find(
        (candidate) =>
          candidate.sourceFilingId === filing.id &&
          candidate.transactionId === transaction.transactionId,
      );

      if (existing !== undefined) {
        Object.assign(existing, transaction);
        return existing;
      }

      const created = {
        id: `transaction-${this.transactions.length + index + 1}`,
        sourceFilingId: filing.id,
        ...transaction,
      } satisfies InsiderTransaction;
      this.transactions.push(created);
      return created;
    });

    return { filing, transactions: nextTransactions };
  }

  async findSourceFiling(source: string, accessionNumber: string): Promise<SourceFiling | null> {
    return (
      this.filings.find(
        (filing) => filing.source === source && filing.accessionNumber === accessionNumber,
      ) ?? null
    );
  }

  async findInsiderTransactions(_query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    return [];
  }

  async findInsiderTransactionsWithFilings(
    _query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    return [];
  }
}

class InMemoryJobRunRepository implements JobRunRepository {
  readonly finishedRuns: JobRun[] = [];
  private currentRun: JobRun | null = null;

  async startJobRun(input: StartJobRunInput): Promise<JobRun> {
    this.currentRun = {
      id: "job-run-1",
      kind: input.kind,
      target: input.target ?? null,
      scheduledFor: input.scheduledFor ?? null,
      startedAt: new Date("2026-07-09T11:00:00.000Z"),
      finishedAt: null,
      status: "running",
      processedCount: 0,
      errorSummary: null,
      metadata: input.metadata ?? {},
    };

    return this.currentRun;
  }

  async finishJobRun(input: FinishJobRunInput): Promise<JobRun> {
    if (this.currentRun === null) {
      throw new Error("No running job");
    }

    const finished = {
      ...this.currentRun,
      finishedAt: input.finishedAt ?? new Date("2026-07-09T11:00:00.000Z"),
      status: input.status,
      processedCount: input.processedCount,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
    } satisfies JobRun;

    this.finishedRuns.push(finished);
    return finished;
  }
}

function defaultReports(): OpenDartElestockReport[] {
  return [
    {
      receiptNumber: "20260705000001",
      receiptDate: new Date("2026-07-04T00:00:00.000Z"),
      issuer: issuers[0],
      issuerName: "삼성전자",
      ownerName: "홍길동",
      ownerRole: "등기임원 · 대표이사",
      ownerRelationship: {
        isRegisteredExecutive: true,
        officerTitle: "대표이사",
        isMajorShareholder: false,
      },
      shareCount: 10_000,
      shareChangeCount: -1_200,
      shareRate: "0.01",
      shareChangeRate: "-0.01",
      sourceUrl: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260705000001",
      raw: { rcept_no: "20260705000001" },
    },
    {
      receiptNumber: "20260705000002",
      receiptDate: new Date("2026-07-03T00:00:00.000Z"),
      issuer: issuers[1],
      issuerName: "SK하이닉스",
      ownerName: "김하이닉",
      ownerRole: "등기임원 · 사장",
      ownerRelationship: {
        isRegisteredExecutive: true,
        officerTitle: "사장",
        isMajorShareholder: false,
      },
      shareCount: 5_000,
      shareChangeCount: 300,
      shareRate: "0.01",
      shareChangeRate: "0.00",
      sourceUrl: "https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20260705000002",
      raw: { rcept_no: "20260705000002" },
    },
  ];
}
