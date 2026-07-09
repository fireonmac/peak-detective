import { fileURLToPath } from "node:url";
import {
  DrizzleIndicatorObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
  indicatorObservations,
  jobRuns,
} from "@peak-detective/db";
import { twelveDataBaselineMappings } from "@peak-detective/market-baselines";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { FixtureMarketBaselineProviderClient } from "../src/job-handlers/market-baselines/fixture-provider.js";
import { ingestMarketBaselines } from "../src/job-handlers/market-baselines/ingest-market-baselines.js";

const connectionString =
  process.env.TEST_DATABASE_URL ?? "postgres://peak:peak@localhost:55432/peak_detective_test";
const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

test("ingest-market-baselines records job runs and stays idempotent", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  const mappings = twelveDataBaselineMappings.slice(0, 2);
  let locked = false;

  try {
    await db.execute(sql`SELECT pg_advisory_lock(73001)`);
    locked = true;
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE indicator_observations, indicator_definitions, market_instruments, job_runs RESTART IDENTITY CASCADE`);

    const dependencies = {
      observationRepository: new DrizzleIndicatorObservationRepository(db),
      jobRunRepository: new DrizzleJobRunRepository(db),
      providerClient: new FixtureMarketBaselineProviderClient(),
      now: () => new Date("2026-06-24T21:10:00.000Z"),
    };

    const first = await ingestMarketBaselines(dependencies, { mappings });
    const second = await ingestMarketBaselines(dependencies, { mappings });

    expect(first).toMatchObject({
      status: "succeeded",
      attemptedCount: 2,
      processedCount: 2,
      failureCount: 0,
    });
    expect(second).toMatchObject({
      status: "succeeded",
      attemptedCount: 2,
      processedCount: 2,
      failureCount: 0,
    });

    const [{ count: observationCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(indicatorObservations);
    const [{ count: jobRunCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(jobRuns);

    expect(observationCount).toBe(2);
    expect(jobRunCount).toBe(2);
  } finally {
    if (locked) {
      await db.execute(sql`SELECT pg_advisory_unlock(73001)`);
    }
    await pool.end();
  }
});
