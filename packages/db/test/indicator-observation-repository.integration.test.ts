import { fileURLToPath } from "node:url";
import type { UpsertSourceFilingWithTransactionsInput } from "@peak-detective/core";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { createDbClient, createPool } from "../src/connection.js";
import { DrizzleIndicatorObservationRepository } from "../src/repositories/indicator-observation-repository.js";
import { DrizzleInvestorFlowObservationRepository } from "../src/repositories/investor-flow-observation-repository.js";
import { DrizzleInsiderTransactionRepository } from "../src/repositories/insider-transaction-repository.js";

const connectionString =
  process.env.TEST_DATABASE_URL ?? "postgres://peak:peak@localhost:55432/peak_detective_test";
const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

test("indicator observation repository upserts and reads PostgreSQL observations", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  const repository = new DrizzleIndicatorObservationRepository(db);
  let locked = false;

  try {
    await db.execute(sql`SELECT pg_advisory_lock(73001)`);
    locked = true;
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE investor_flow_observations, insider_transactions, source_filings, indicator_observations, indicator_definitions, market_instruments, job_runs RESTART IDENTITY CASCADE`);

    const observedAt = new Date("2026-06-24T00:00:00.000Z");
    const first = await repository.upsertIndicatorObservation({
      instrument: {
        symbol: "KOSPI",
        name: "KOSPI Composite",
        assetClass: "equity_index",
        market: "KRX",
        timezone: "Asia/Seoul",
        source: "fixture",
        sourceMetadata: { providerSymbol: "KS11" },
      },
      definition: {
        key: "close",
        name: "Close",
        unit: "point",
        description: "Daily close",
        source: "fixture",
        sourceMetadata: {},
      },
      observedAt,
      source: "fixture",
      rawValue: "2800.00000000",
      normalizedScore: "0.420000",
      status: "fresh",
      sourceMetadata: { observedTimezone: "Asia/Seoul" },
    });

    const second = await repository.upsertIndicatorObservation({
      instrument: {
        symbol: "KOSPI",
        name: "KOSPI Composite",
        assetClass: "equity_index",
        market: "KRX",
        timezone: "Asia/Seoul",
        source: "fixture",
        sourceMetadata: { providerSymbol: "KS11" },
      },
      definition: {
        key: "close",
        name: "Close",
        unit: "point",
        description: "Daily close",
        source: "fixture",
        sourceMetadata: {},
      },
      observedAt,
      source: "fixture",
      rawValue: "2810.00000000",
      normalizedScore: "0.500000",
      status: "fresh",
      sourceMetadata: { observedTimezone: "Asia/Seoul", revised: true },
    });

    expect(second.id).toBe(first.id);
    expect(second.rawValue).toBe("2810.00000000");

    const latest = await repository.findLatestIndicatorObservation("KOSPI", "close");
    expect(latest?.id).toBe(first.id);
    expect(latest?.normalizedScore).toBe("0.500000");

    const range = await repository.findIndicatorObservationsInRange({
      instrumentSymbol: "KOSPI",
      definitionKey: "close",
      from: new Date("2026-06-23T00:00:00.000Z"),
      to: new Date("2026-06-25T00:00:00.000Z"),
    });

    expect(range).toHaveLength(1);
    expect(range[0]?.status).toBe("fresh");
  } finally {
    if (locked) {
      await db.execute(sql`SELECT pg_advisory_unlock(73001)`);
    }
    await pool.end();
  }
});

test("insider transaction repository upserts source filings and transactions", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  const repository = new DrizzleInsiderTransactionRepository(db);
  let locked = false;

  try {
    await db.execute(sql`SELECT pg_advisory_lock(73001)`);
    locked = true;
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE investor_flow_observations, insider_transactions, source_filings, indicator_observations, indicator_definitions, market_instruments, job_runs RESTART IDENTITY CASCADE`);

    const filingInput = {
      source: "sec-edgar",
      issuerCik: "0001045810",
      accessionNumber: "0001045810-26-000123",
      formType: "4",
      filedAt: new Date("2026-06-21T00:00:00.000Z"),
      receivedAt: new Date("2026-06-22T03:10:00.000Z"),
      sourceUrl:
        "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
      sourceHash: "sha256:fixture-v1",
      amendedAccessionNumber: null,
      isLatest: true,
      parseStatus: "parsed" as const,
      parseError: null,
      metadata: { documentType: "4" },
    };

    const first = await repository.upsertSourceFilingWithTransactions({
      filing: filingInput,
      transactions: [
        {
          transactionId: "0001771340:2026-06-21:S:0",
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
          footnoteIds: ["F1"],
          footnoteTexts: [
            "Sale pursuant to a Rule 10b5-1 trading plan adopted on March 1, 2026.",
          ],
          metadata: { securityTitle: "Common Stock" },
        },
        {
          transactionId: "0001771340:2026-06-21:F:1",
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
          transactionCode: "F",
          acquiredDisposedCode: "D",
          shares: "100.00000000",
          pricePerShare: "145.25000000",
          postTransactionShares: "49900.00000000",
          directOrIndirectOwnership: "D",
          plannedStatus: "unknown",
          category: "excluded",
          excludedReason: "tax_withholding",
          footnoteIds: [],
          footnoteTexts: [],
          metadata: { securityTitle: "Common Stock" },
        },
      ],
    });

    const second = await repository.upsertSourceFilingWithTransactions({
      filing: {
        ...filingInput,
        sourceHash: "sha256:fixture-v2",
        metadata: { documentType: "4", revised: true },
      },
      transactions: [
        {
          ...first.transactions[0],
          shares: "1250.00000000",
          metadata: { securityTitle: "Common Stock", revised: true },
        },
      ].map(({ id: _id, sourceFilingId: _sourceFilingId, ...transaction }) => transaction),
    });

    expect(second.filing.id).toBe(first.filing.id);
    expect(second.filing.sourceHash).toBe("sha256:fixture-v2");
    expect(second.transactions[0]?.id).toBe(first.transactions[0]?.id);
    expect(second.transactions[0]?.shares).toBe("1250.00000000");

    const filing = await repository.findSourceFiling("sec-edgar", "0001045810-26-000123");
    expect(filing?.id).toBe(first.filing.id);
    expect(filing?.metadata).toEqual({ documentType: "4", revised: true });

    const transactions = await repository.findInsiderTransactions({
      issuerCik: "0001045810",
      from: new Date("2026-06-20T00:00:00.000Z"),
      to: new Date("2026-06-22T00:00:00.000Z"),
      categories: ["eligible_sale"],
    });

    expect(transactions).toHaveLength(1);
    expect(transactions[0]).toMatchObject({
      reportingOwnerCik: "0001771340",
      category: "eligible_sale",
      plannedStatus: "yes",
      footnoteIds: ["F1"],
    });

    const joinedRows = await repository.findInsiderTransactionsWithFilings({
      issuerCik: "0001045810",
      from: new Date("2026-06-20T00:00:00.000Z"),
      to: new Date("2026-06-22T00:00:00.000Z"),
      categories: ["eligible_sale"],
    });

    expect(joinedRows).toHaveLength(1);
    expect(joinedRows[0]).toMatchObject({
      filing: {
        accessionNumber: "0001045810-26-000123",
        sourceUrl:
          "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
        metadata: { documentType: "4", revised: true },
      },
      transaction: {
        transactionCode: "S",
        category: "eligible_sale",
      },
    });

    const sourceFilteredRows = await repository.findInsiderTransactionsWithFilings({
      issuerCik: "0001045810",
      from: new Date("2026-06-20T00:00:00.000Z"),
      to: new Date("2026-06-22T00:00:00.000Z"),
      source: "opendart-elestock",
    });

    expect(sourceFilteredRows).toHaveLength(0);

    const remainingTransactions = await repository.findInsiderTransactions({
      issuerCik: "0001045810",
      from: new Date("2026-06-20T00:00:00.000Z"),
      to: new Date("2026-06-22T00:00:00.000Z"),
    });

    expect(remainingTransactions).toHaveLength(1);
    expect(remainingTransactions[0]?.transactionCode).toBe("S");

    const restored = await repository.upsertSourceFilingWithTransactions({
      filing: {
        ...filingInput,
        sourceHash: "sha256:fixture-v3",
        metadata: { documentType: "4", restored: true },
      },
      transactions: first.transactions.map(
        ({ id: _id, sourceFilingId: _sourceFilingId, ...transaction }) => transaction,
      ),
    });

    const { id: _validId, sourceFilingId: _validSourceFilingId, ...validTransaction } =
      restored.transactions[0]!;
    const { id: _invalidId, sourceFilingId: _invalidSourceFilingId, ...transactionToInvalidate } =
      restored.transactions[1]!;
    const validUpdatedTransaction = {
      ...validTransaction,
      shares: "1300.00000000",
      metadata: { securityTitle: "Common Stock", failedAttempt: true },
    };
    const invalidTransaction = {
      ...transactionToInvalidate,
      transactionId: "0001771340:2026-06-21:S:invalid",
      plannedStatus: "invalid",
    } as unknown as UpsertSourceFilingWithTransactionsInput["transactions"][number];

    await expect(
      repository.upsertSourceFilingWithTransactions({
        filing: {
          ...filingInput,
          sourceHash: "sha256:fixture-v4",
          metadata: { documentType: "4", failedAttempt: true },
        },
        transactions: [
          validUpdatedTransaction,
          invalidTransaction,
        ],
      }),
    ).rejects.toThrow();

    const rolledBackFiling = await repository.findSourceFiling("sec-edgar", "0001045810-26-000123");
    expect(rolledBackFiling?.sourceHash).toBe("sha256:fixture-v3");
    expect(rolledBackFiling?.metadata).toEqual({ documentType: "4", restored: true });

    const rolledBackTransactions = await repository.findInsiderTransactions({
      issuerCik: "0001045810",
      from: new Date("2026-06-20T00:00:00.000Z"),
      to: new Date("2026-06-22T00:00:00.000Z"),
    });

    expect(rolledBackTransactions).toHaveLength(2);
    expect(rolledBackTransactions.map((transaction) => transaction.transactionCode).sort()).toEqual([
      "F",
      "S",
    ]);
    expect(
      rolledBackTransactions.find((transaction) => transaction.transactionCode === "S")?.shares,
    ).toBe("1200.00000000");
  } finally {
    if (locked) {
      await db.execute(sql`SELECT pg_advisory_unlock(73001)`);
    }
    await pool.end();
  }
});

test("investor flow repository upserts and reads market observations", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  const repository = new DrizzleInvestorFlowObservationRepository(db);
  let locked = false;

  try {
    await db.execute(sql`SELECT pg_advisory_lock(73001)`);
    locked = true;
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE investor_flow_observations, insider_transactions, source_filings, indicator_observations, indicator_definitions, market_instruments, job_runs RESTART IDENTITY CASCADE`);

    const observedOn = new Date("2026-07-01T00:00:00.000Z");
    const first = await repository.upsertInvestorFlowObservations([
      {
        market: "KOSPI",
        observedOn,
        investorType: "individual",
        source: "pykrx",
        buyAmountKrw: "10000",
        sellAmountKrw: "9000",
        netBuyAmountKrw: "1000",
        status: "fresh",
        sourceUrl: "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
        sourceMetadata: { provider: "pykrx" },
        receivedAt: new Date("2026-07-09T01:00:00.000Z"),
      },
    ]);
    const second = await repository.upsertInvestorFlowObservations([
      {
        market: "KOSPI",
        observedOn,
        investorType: "individual",
        source: "pykrx",
        buyAmountKrw: "11000",
        sellAmountKrw: "9500",
        netBuyAmountKrw: "1500",
        status: "fresh",
        sourceUrl: "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
        sourceMetadata: { provider: "pykrx", revised: true },
        receivedAt: new Date("2026-07-09T02:00:00.000Z"),
      },
    ]);

    expect(second[0]?.id).toBe(first[0]?.id);
    expect(second[0]?.netBuyAmountKrw).toBe("1500");

    const observations = await repository.findInvestorFlowObservationsInRange({
      market: "KOSPI",
      from: new Date("2026-07-01T00:00:00.000Z"),
      to: new Date("2026-07-02T00:00:00.000Z"),
    });

    expect(observations).toHaveLength(1);
    expect(observations[0]).toMatchObject({
      market: "KOSPI",
      investorType: "individual",
      buyAmountKrw: "11000",
      sellAmountKrw: "9500",
      netBuyAmountKrw: "1500",
      status: "fresh",
    });
  } finally {
    if (locked) {
      await db.execute(sql`SELECT pg_advisory_unlock(73001)`);
    }
    await pool.end();
  }
});
