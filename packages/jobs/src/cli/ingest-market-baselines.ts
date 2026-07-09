import {
  DrizzleIndicatorObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { FixtureMarketBaselineProviderClient as FixtureProvider } from "../job-handlers/market-baselines/fixture-provider.js";
import { ingestMarketBaselines } from "../job-handlers/market-baselines/ingest-market-baselines.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  console.warn("ingest-market-baselines:fixture writes deterministic fixture data, not live provider data.");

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
