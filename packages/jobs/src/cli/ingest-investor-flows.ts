import {
  DrizzleInvestorFlowObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import type { InvestorFlowMarket } from "@peak-detective/core";
import type { IngestInvestorFlowsOptions } from "../job-handlers/investor-flows/ingest-investor-flows.js";
import { ingestInvestorFlows } from "../job-handlers/investor-flows/ingest-investor-flows.js";
import { PykrxInvestorFlowProviderClient } from "../job-handlers/investor-flows/pykrx-provider.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  const options = parseArgs(process.argv.slice(2));
  const summary = await ingestInvestorFlows({
    investorFlowObservationRepository: new DrizzleInvestorFlowObservationRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    providerClient: new PykrxInvestorFlowProviderClient(),
  }, options);

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}

function parseArgs(args: string[]): IngestInvestorFlowsOptions {
  const values = new Map<string, string>();

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") {
      continue;
    }

    if (!arg.startsWith("--")) {
      continue;
    }

    const [key, inlineValue] = arg.slice(2).split("=", 2);
    const value = inlineValue ?? args[index + 1];
    if (value === undefined || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }

    values.set(key, value);
    if (inlineValue === undefined) {
      index += 1;
    }
  }

  const to = parseDate(values.get("to") ?? todayIsoDate());
  const from = parseDate(values.get("from") ?? daysBeforeIsoDate(to, 10));
  const market = values.get("market") ?? "KOSPI";

  if (market !== "KOSPI" && market !== "KOSDAQ") {
    throw new Error("--market must be KOSPI or KOSDAQ");
  }

  return {
    market: market satisfies InvestorFlowMarket,
    from,
    to,
  };
}

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Date must be YYYY-MM-DD: ${value}`);
  }

  return new Date(`${value}T00:00:00.000Z`);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBeforeIsoDate(date: Date, days: number): string {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() - days);
  return copy.toISOString().slice(0, 10);
}
