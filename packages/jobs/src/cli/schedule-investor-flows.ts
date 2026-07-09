import {
  DrizzleInvestorFlowObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import type { InvestorFlowMarket } from "@peak-detective/core";
import { ingestInvestorFlows } from "../investor-flows/ingest-investor-flows.js";
import {
  formatKstDateTime,
  kstDate,
  nextInvestorFlowScheduledRun,
} from "../investor-flows/investor-flow-scheduler.js";
import { PykrxInvestorFlowProviderClient } from "../investor-flows/pykrx-provider.js";

interface InvestorFlowScheduleConfig {
  market: InvestorFlowMarket;
  runAtKst: {
    hour: number;
    minute: number;
  };
  lookbackDays: number;
  retryCount: number;
  retryDelayMs: number;
  skipWeekends: boolean;
}

const config = readConfig(process.env);

console.log(JSON.stringify({
  service: "investor-flow-scheduler",
  status: "started",
  market: config.market,
  runAtKst: formatTime(config.runAtKst),
  lookbackDays: config.lookbackDays,
  retryCount: config.retryCount,
  retryDelaySeconds: config.retryDelayMs / 1000,
  skipWeekends: config.skipWeekends,
}, null, 2));

while (true) {
  const now = new Date();
  const nextRun = nextInvestorFlowScheduledRun(now, config);
  const waitMs = Math.max(0, nextRun.getTime() - now.getTime());

  console.log(JSON.stringify({
    service: "investor-flow-scheduler",
    status: "waiting",
    nextRunAt: nextRun.toISOString(),
    nextRunAtKst: formatKstDateTime(nextRun),
    waitSeconds: Math.round(waitMs / 1000),
  }, null, 2));

  await sleep(waitMs);
  await runWithRetries(config);
}

async function runWithRetries(config: InvestorFlowScheduleConfig): Promise<void> {
  for (let attempt = 0; attempt <= config.retryCount; attempt += 1) {
    const attemptStartedAt = new Date();
    const to = parseIsoDate(kstDate(attemptStartedAt));
    const from = addUtcDays(to, -config.lookbackDays);
    const summary = await runAttempt(config, from, to);

    console.log(JSON.stringify({
      service: "investor-flow-scheduler",
      status: summary.status,
      attempt: attempt + 1,
      maxAttempts: config.retryCount + 1,
      market: summary.market,
      from: summary.from,
      to: summary.to,
      processedCount: summary.processedCount,
      requestCount: summary.requestCount,
      failure: summary.failure,
      finishedAt: new Date().toISOString(),
    }, null, 2));

    if (summary.status === "succeeded") {
      return;
    }

    if (attempt < config.retryCount) {
      await sleep(config.retryDelayMs);
    }
  }
}

async function runAttempt(
  config: InvestorFlowScheduleConfig,
  from: Date,
  to: Date,
): ReturnType<typeof ingestInvestorFlows> {
  try {
    return await runOnce(config, from, to);
  } catch (error) {
    return {
      jobRunId: "unrecorded",
      status: "failed",
      market: config.market,
      from: formatIsoDate(from),
      to: formatIsoDate(to),
      processedCount: 0,
      requestCount: 0,
      failure: {
        reason: "scheduler_exception",
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

async function runOnce(
  config: InvestorFlowScheduleConfig,
  from: Date,
  to: Date,
): ReturnType<typeof ingestInvestorFlows> {
  const pool = createPool();
  const db = createDbClient(pool);

  try {
    return await ingestInvestorFlows({
      investorFlowObservationRepository: new DrizzleInvestorFlowObservationRepository(db),
      jobRunRepository: new DrizzleJobRunRepository(db),
      providerClient: new PykrxInvestorFlowProviderClient(),
    }, {
      market: config.market,
      from,
      to,
    });
  } finally {
    await pool.end();
  }
}

function readConfig(env: NodeJS.ProcessEnv): InvestorFlowScheduleConfig {
  const market = env.INVESTOR_FLOW_INGEST_MARKET ?? "KOSPI";
  if (market !== "KOSPI" && market !== "KOSDAQ") {
    throw new Error("INVESTOR_FLOW_INGEST_MARKET must be KOSPI or KOSDAQ.");
  }

  return {
    market: market satisfies InvestorFlowMarket,
    runAtKst: parseRunAtKst(env.INVESTOR_FLOW_INGEST_RUN_AT_KST ?? "18:30"),
    lookbackDays: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_LOOKBACK_DAYS ?? "10", "INVESTOR_FLOW_INGEST_LOOKBACK_DAYS"),
    retryCount: parseNonNegativeInteger(env.INVESTOR_FLOW_INGEST_RETRY_COUNT ?? "3", "INVESTOR_FLOW_INGEST_RETRY_COUNT"),
    retryDelayMs: parsePositiveInteger(env.INVESTOR_FLOW_INGEST_RETRY_DELAY_SECONDS ?? "1800", "INVESTOR_FLOW_INGEST_RETRY_DELAY_SECONDS") * 1000,
    skipWeekends: (env.INVESTOR_FLOW_INGEST_SKIP_WEEKENDS ?? "1") !== "0",
  };
}

function parseRunAtKst(value: string): InvestorFlowScheduleConfig["runAtKst"] {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) {
    throw new Error(`INVESTOR_FLOW_INGEST_RUN_AT_KST must be HH:MM: ${value}`);
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`INVESTOR_FLOW_INGEST_RUN_AT_KST is out of range: ${value}`);
  }

  return { hour, minute };
}

function parsePositiveInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}

function parseNonNegativeInteger(value: string, name: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer.`);
  }

  return parsed;
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function parseIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatTime(time: InvestorFlowScheduleConfig["runAtKst"]): string {
  return `${pad2(time.hour)}:${pad2(time.minute)}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
