import {
  DrizzleIndicatorObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { FixtureMarketBaselineProviderClient as FixtureProvider } from "../market-baselines/fixture-provider.js";
import { ingestMarketBaselines } from "../market-baselines/ingest-market-baselines.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  const summary = await ingestMarketBaselines({
    observationRepository: new DrizzleIndicatorObservationRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    providerClient: new FixtureProvider(),
  });

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
