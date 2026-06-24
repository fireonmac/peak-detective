import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { createDbClient, createPool } from "../src/connection.js";
import { DrizzleIndicatorObservationRepository } from "../src/repositories/indicator-observation-repository.js";

const connectionString =
  process.env.TEST_DATABASE_URL ?? "postgres://peak:peak@localhost:55432/peak_detective_test";
const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

test("indicator observation repository upserts and reads PostgreSQL observations", async () => {
  const pool = createPool(connectionString);
  const db = createDbClient(pool);
  const repository = new DrizzleIndicatorObservationRepository(db);

  try {
    await migrate(db, { migrationsFolder });
    await db.execute(sql`TRUNCATE indicator_observations, indicator_definitions, market_instruments, job_runs RESTART IDENTITY CASCADE`);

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
    await pool.end();
  }
});
