import {
  DrizzleInsiderTransactionRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { SecEdgarFilingProvider } from "@peak-detective/insider-trades";
import { ingestInsiderTrades } from "../job-handlers/insider-trades/ingest-insider-trades.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  const summary = await ingestInsiderTrades({
    insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    filingProvider: new SecEdgarFilingProvider({
      maxFilingsPerIssuer: parsePositiveInteger(
        process.env.SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER ?? "8",
        "SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER",
      ),
      requestDelayMs: parsePositiveInteger(
        process.env.SEC_INSIDER_INGEST_REQUEST_DELAY_MS ?? "250",
        "SEC_INSIDER_INGEST_REQUEST_DELAY_MS",
      ),
      requestTimeoutMs: parsePositiveInteger(
        process.env.SEC_INSIDER_INGEST_REQUEST_TIMEOUT_MS ?? "10000",
        "SEC_INSIDER_INGEST_REQUEST_TIMEOUT_MS",
      ),
      userAgent: process.env.SEC_USER_AGENT,
    }),
    now: () => new Date(),
  }, {
    jobKind: "insider-trades:ingest-sec",
    scheduledFor: new Date(),
    target: "insider-trades",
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
