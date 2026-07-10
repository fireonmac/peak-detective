import {
  DrizzleInsiderTransactionRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createOpenDartElestockProviderClient,
  insiderTradeDartIssuers,
} from "@peak-detective/insider-trades";
import { ingestOpenDartElestock } from "../job-handlers/insider-trades/ingest-opendart-elestock.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  const summary = await ingestOpenDartElestock({
    insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    providerClient: createOpenDartElestockProviderClient({
      apiKey: process.env.OPENDART_API_KEY,
    }),
  }, {
    issuers: insiderTradeDartIssuers,
    requestDelayMs: parsePositiveInteger(
      process.env.OPENDART_ELESTOCK_INGEST_REQUEST_DELAY_MS ?? "1000",
      "OPENDART_ELESTOCK_INGEST_REQUEST_DELAY_MS",
    ),
    requestTimeoutMs: parsePositiveInteger(
      process.env.OPENDART_ELESTOCK_INGEST_REQUEST_TIMEOUT_MS ?? "10000",
      "OPENDART_ELESTOCK_INGEST_REQUEST_TIMEOUT_MS",
    ),
  });

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}

function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}
