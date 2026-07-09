import {
  DrizzleInsiderTransactionRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { FixtureInsiderTradeFilingProvider as FixtureProvider } from "../job-handlers/insider-trades/fixture-provider.js";
import { ingestInsiderTrades } from "../job-handlers/insider-trades/ingest-insider-trades.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  console.warn("ingest-insider-trades:fixture writes deterministic fixture data, not live SEC data.");

  const summary = await ingestInsiderTrades({
    insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    filingProvider: new FixtureProvider(),
  });

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
