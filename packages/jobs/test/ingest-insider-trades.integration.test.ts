import { fileURLToPath } from "node:url";
import {
  DrizzleInsiderTransactionRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
  insiderTransactions,
  jobRuns,
  sourceFilings,
} from "@peak-detective/db";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { FixtureInsiderTradeFilingProvider } from "../src/job-handlers/insider-trades/fixture-provider.js";
import { ingestInsiderTrades } from "../src/job-handlers/insider-trades/ingest-insider-trades.js";

const connectionString =
  process.env.TEST_DATABASE_URL ?? "postgres://peak:peak@localhost:55432/peak_detective_test";
const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

test("ingest-insider-trades records job runs and stays idempotent", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  let locked = false;

  try {
    await db.execute(sql`SELECT pg_advisory_lock(73001)`);
    locked = true;
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE insider_transactions, source_filings, job_runs RESTART IDENTITY CASCADE`);

    const dependencies = {
      insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
      jobRunRepository: new DrizzleJobRunRepository(db),
      filingProvider: new FixtureInsiderTradeFilingProvider(),
      now: () => new Date("2026-06-25T01:00:00.000Z"),
    };

    const first = await ingestInsiderTrades(dependencies);
    const second = await ingestInsiderTrades(dependencies);

    expect(first).toMatchObject({
      status: "succeeded",
      attemptedFilingCount: 1,
      processedFilingCount: 1,
      storedTransactionCount: 4,
      failureCount: 0,
    });
    expect(second).toMatchObject({
      status: "succeeded",
      attemptedFilingCount: 1,
      processedFilingCount: 1,
      storedTransactionCount: 4,
      failureCount: 0,
    });

    const [{ count: filingCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(sourceFilings);
    const [{ count: transactionCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(insiderTransactions);
    const [{ count: jobRunCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(jobRuns);

    expect(filingCount).toBe(1);
    expect(transactionCount).toBe(4);
    expect(jobRunCount).toBe(2);
  } finally {
    if (locked) {
      await db.execute(sql`SELECT pg_advisory_unlock(73001)`);
    }
    await pool.end();
  }
});
