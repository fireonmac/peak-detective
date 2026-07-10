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
import { expect, test } from "vitest";
import {
  FixtureInsiderTradeFilingProvider,
  defaultInsiderTradeOwnershipXmlFilings,
} from "../src/job-handlers/insider-trades/fixture-provider.js";
import type {
  InsiderTradeFilingProviderRunMetadata,
  InsiderTradeFilingProviderWithRunMetadata,
  InsiderTradeOwnershipXmlFiling,
} from "@peak-detective/insider-trades";
import { ingestInsiderTrades } from "../src/job-handlers/insider-trades/ingest-insider-trades.js";

test("ingest-insider-trades stores parsed fixture filings and records job metadata", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestInsiderTrades({
    insiderTransactionRepository,
    jobRunRepository,
    filingProvider: new FixtureInsiderTradeFilingProvider(),
    now: () => new Date("2026-06-25T01:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "succeeded",
    attemptedFilingCount: 1,
    processedFilingCount: 1,
    storedTransactionCount: 4,
    failureCount: 0,
  });
  expect(insiderTransactionRepository.filings[0]).toMatchObject({
    source: "sec-edgar-fixture",
    issuerCik: "0001045810",
    accessionNumber: "0001045810-26-000123",
    formType: "4",
    parseStatus: "parsed",
  });
  expect(insiderTransactionRepository.transactions).toHaveLength(4);
  expect(insiderTransactionRepository.transactions[0]).toMatchObject({
    reportingOwnerCik: "0001771340",
    reportingOwnerName: "Example Officer",
    category: "eligible_sale",
    plannedStatus: "yes",
    shares: "1200.00000000",
    pricePerShare: "145.25000000",
    footnoteIds: ["F1"],
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "succeeded",
    processedCount: 1,
    metadata: {
      attemptedFilingCount: 1,
      processedFilingCount: 1,
      storedTransactionCount: 4,
      failureCount: 0,
    },
  });
});

test("ingest-insider-trades accepts scheduler job metadata", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();
  const scheduledFor = new Date("2026-07-09T03:30:00.000Z");

  await ingestInsiderTrades({
    insiderTransactionRepository,
    jobRunRepository,
    filingProvider: new FixtureInsiderTradeFilingProvider(),
    now: () => new Date("2026-07-09T03:31:00.000Z"),
  }, {
    jobKind: "insider-trades:ingest-sec",
    scheduledFor,
  });

  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    kind: "insider-trades:ingest-sec",
    scheduledFor,
    status: "succeeded",
    metadata: {
      attemptedFilingCount: 1,
      processedFilingCount: 1,
    },
  });
});

test("ingest-insider-trades records partial success when a fixture cannot be parsed", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestInsiderTrades({
    insiderTransactionRepository,
    jobRunRepository,
    filingProvider: new FixtureInsiderTradeFilingProvider([
      ...defaultInsiderTradeOwnershipXmlFilings,
      {
        source: "sec-edgar-fixture",
        accessionNumber: "0001045810-26-000999",
        sourceUrl:
          "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000999/ownership.xml",
        filedAt: new Date("2026-06-23T00:00:00.000Z"),
        receivedAt: new Date("2026-06-23T03:10:00.000Z"),
        ownershipXml: "<ownershipDocument><documentType>4</documentType>",
      },
    ]),
    now: () => new Date("2026-06-25T01:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "partial",
    attemptedFilingCount: 2,
    processedFilingCount: 1,
    storedTransactionCount: 4,
    failureCount: 1,
    failures: [
      {
        accessionNumber: "0001045810-26-000999",
        reason: "invalid_xml",
      },
    ],
  });
  expect(jobRunRepository.finishedRuns[0]?.errorSummary).toBe(
    "0001045810-26-000999:invalid_xml",
  );
});

test("ingest-insider-trades records failed job run when provider listing fails", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();

  const summary = await ingestInsiderTrades({
    insiderTransactionRepository,
    jobRunRepository,
    filingProvider: {
      async listOwnershipXmlFilings() {
        throw new Error("SEC submissions unavailable");
      },
    },
    now: () => new Date("2026-06-25T01:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "failed",
    attemptedFilingCount: 0,
    processedFilingCount: 0,
    storedTransactionCount: 0,
    failureCount: 1,
    failures: [
      {
        stage: "list_filings",
        reason: "provider_error",
        message: "SEC submissions unavailable",
      },
    ],
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "failed",
    processedCount: 0,
    errorSummary: "list_filings:provider_error",
  });
});

test("ingest-insider-trades records provider metadata failures", async () => {
  const insiderTransactionRepository = new InMemoryInsiderTransactionRepository();
  const jobRunRepository = new InMemoryJobRunRepository();
  const providerMetadata: InsiderTradeFilingProviderRunMetadata = {
    source: "sec-edgar",
    issuerCount: 1,
    requestCount: 1,
    providerFailureCount: 1,
    skippedFilingCount: 0,
    failures: [
      {
        stage: "issuer",
        issuerCik: "0001045810",
        issuerSymbol: "NVDA",
        reason: "provider_error",
        message: "SEC EDGAR submissions JSON did not match schema",
      },
    ],
  };
  const filingProvider: InsiderTradeFilingProviderWithRunMetadata = {
    async listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]> {
      return [];
    },
    getLastRunMetadata() {
      return providerMetadata;
    },
  };

  const summary = await ingestInsiderTrades({
    insiderTransactionRepository,
    jobRunRepository,
    filingProvider,
    now: () => new Date("2026-06-25T01:00:00.000Z"),
  });

  expect(summary).toMatchObject({
    status: "failed",
    attemptedFilingCount: 0,
    processedFilingCount: 0,
    failureCount: 1,
    providerMetadata: {
      requestCount: 1,
      providerFailureCount: 1,
    },
  });
  expect(jobRunRepository.finishedRuns[0]).toMatchObject({
    status: "failed",
    errorSummary: "NVDA:provider_error",
    metadata: {
      failureCount: 1,
      providerMetadata: {
        requestCount: 1,
        providerFailureCount: 1,
      },
    },
  });
});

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

  async findInsiderTransactions(query: InsiderTransactionQuery): Promise<InsiderTransaction[]> {
    const filingIds = this.filings
      .filter((filing) => filing.issuerCik === query.issuerCik)
      .map((filing) => filing.id);

    return this.transactions.filter(
      (transaction) =>
        filingIds.includes(transaction.sourceFilingId) &&
        transaction.transactionDate >= query.from &&
        transaction.transactionDate <= query.to &&
        (query.categories === undefined || query.categories.includes(transaction.category)),
    );
  }

  async findInsiderTransactionsWithFilings(
    query: InsiderTransactionQuery,
  ): Promise<InsiderTransactionWithFiling[]> {
    const filingById = new Map(this.filings.map((filing) => [filing.id, filing]));

    return (await this.findInsiderTransactions(query)).flatMap((transaction) => {
      const filing = filingById.get(transaction.sourceFilingId);
      return filing === undefined ? [] : [{ filing, transaction }];
    });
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
      startedAt: new Date("2026-06-25T01:00:00.000Z"),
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
      finishedAt: input.finishedAt ?? new Date("2026-06-25T01:00:00.000Z"),
      status: input.status,
      processedCount: input.processedCount,
      errorSummary: input.errorSummary ?? null,
      metadata: input.metadata ?? {},
    } satisfies JobRun;

    this.finishedRuns.push(finished);
    return finished;
  }
}
