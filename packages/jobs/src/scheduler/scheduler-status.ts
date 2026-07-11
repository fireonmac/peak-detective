import type {
  InvestorFlowMarket,
  JobRunStatus,
  JobStatus,
} from "@peak-detective/core";
import type {
  SchedulerJobCadence,
  SchedulerJobProfile,
} from "./scheduler.js";

export type SchedulerMonitorHealth = "ok" | "warn" | "fail" | "unknown";

export interface SchedulerStatusCatalogJob {
  name: string;
  description: string;
  profile: SchedulerJobProfile;
}

export interface SchedulerStatusReportRow {
  name: string;
  description: string;
  profile: SchedulerJobProfile;
  health: SchedulerMonitorHealth;
  lastStatus: Exclude<JobRunStatus, "running"> | null;
  lastFinishedAt: Date | null;
  lastSucceededAt: Date | null;
  nextScheduledFor: Date | null;
  errorSummary: string | null;
  note: string;
}

export interface SchedulerStatusReportOptions {
  catalog: SchedulerStatusCatalogJob[];
  statuses: JobStatus[];
  now: Date;
  intervalOverdueGraceMs?: number;
  dailyOverdueGraceMs?: number;
}

export function createSchedulerStatusCatalog(env: NodeJS.ProcessEnv): SchedulerStatusCatalogJob[] {
  const marketStripIntervalMs =
    parsePositiveInteger(env.MARKET_STRIP_WARM_INTERVAL_SECONDS ?? "300", "MARKET_STRIP_WARM_INTERVAL_SECONDS") * 1000;
  const cleanupIntervalMs =
    parsePositiveInteger(env.JOB_RUN_CLEANUP_INTERVAL_SECONDS ?? "86400", "JOB_RUN_CLEANUP_INTERVAL_SECONDS") * 1000;
  const hormuzAisProvider = env.HORMUZ_AIS_PROVIDER ?? "disabled";
  const hormuzAisIntervalMs =
    parsePositiveInteger(env.HORMUZ_AIS_WARM_INTERVAL_SECONDS ?? "90", "HORMUZ_AIS_WARM_INTERVAL_SECONDS") * 1000;
  const investorFlowMarkets = parseInvestorFlowMarkets(
    env.INVESTOR_FLOW_INGEST_MARKETS ?? env.INVESTOR_FLOW_INGEST_MARKET ?? "KOSPI,KOSDAQ",
  );
  const investorFlowRunAtKst = parseRunAtKst(
    env.INVESTOR_FLOW_INGEST_RUN_AT_KST ?? "18:30",
    "INVESTOR_FLOW_INGEST_RUN_AT_KST",
  );
  const secRunAtKst = parseRunAtKst(
    env.SEC_INSIDER_INGEST_RUN_AT_KST ?? "12:30",
    "SEC_INSIDER_INGEST_RUN_AT_KST",
  );
  const openDartRunAtKst = parseRunAtKst(
    env.OPENDART_ELESTOCK_INGEST_RUN_AT_KST ?? "20:00",
    "OPENDART_ELESTOCK_INGEST_RUN_AT_KST",
  );

  const jobs: SchedulerStatusCatalogJob[] = [
    {
      name: "market-strip:warm",
      description: "Warm market strip latest cache",
      profile: {
        domain: "market-baselines",
        category: "cache-warm",
        source: "yahoo+coinbase",
        storage: "valkey",
        cadence: {
          kind: "interval",
          intervalMs: marketStripIntervalMs,
        },
        freshnessPolicy: "latest-cache-with-stale-fallback",
      },
    },
    ...(hormuzAisProvider === "aisstream"
      ? [{
          name: "hormuz-live:warm",
          description: "Warm Hormuz live AIS latest snapshot",
          profile: {
            domain: "hormuz-live",
            category: "data-ingest",
            source: hormuzAisProvider,
            storage: "valkey",
            cadence: {
              kind: "interval",
              intervalMs: hormuzAisIntervalMs,
            },
            freshnessPolicy: "latest-cache-with-30m-summary",
          },
        } satisfies SchedulerStatusCatalogJob]
      : []),
    ...investorFlowMarkets.map((market): SchedulerStatusCatalogJob => ({
      name: `investor-flows:ingest-${market.toLowerCase()}`,
      description: `Ingest ${market} investor flows`,
      profile: {
        domain: "investor-flows",
        category: "data-ingest",
        source: "krx-pykrx",
        storage: "postgres",
        cadence: dailyCadence({
          ...investorFlowRunAtKst,
          skipWeekends: (env.INVESTOR_FLOW_INGEST_SKIP_WEEKENDS ?? "1") !== "0",
        }),
        freshnessPolicy: "daily-after-market-close",
      },
    })),
    {
      name: "insider-trades:ingest-sec",
      description: "Ingest SEC insider trades",
      profile: {
        domain: "insider-trades",
        category: "data-ingest",
        source: "sec-edgar",
        storage: "postgres",
        cadence: dailyCadence({
          ...secRunAtKst,
          skipWeekends: (env.SEC_INSIDER_INGEST_SKIP_WEEKENDS ?? "0") !== "0",
        }),
        freshnessPolicy: "daily-recent-window",
      },
    },
    {
      name: "insider-trades:ingest-opendart-elestock",
      description: "Ingest OpenDART executive and major-shareholder reports",
      profile: {
        domain: "insider-trades",
        category: "data-ingest",
        source: "opendart-elestock",
        storage: "postgres",
        cadence: dailyCadence({
          ...openDartRunAtKst,
          skipWeekends: (env.OPENDART_ELESTOCK_INGEST_SKIP_WEEKENDS ?? "0") !== "0",
        }),
        freshnessPolicy: "daily-recent-window",
      },
    },
    {
      name: "job-runs:cleanup",
      description: "Delete expired job run records",
      profile: {
        domain: "operations",
        category: "maintenance",
        source: "postgres",
        storage: "postgres",
        cadence: {
          kind: "interval",
          intervalMs: cleanupIntervalMs,
        },
        freshnessPolicy: "retention-window",
      },
    },
  ];

  return jobs;
}

export function buildSchedulerStatusReport(options: SchedulerStatusReportOptions): SchedulerStatusReportRow[] {
  const statusesByName = new Map(options.statuses.map((status) => [status.jobName, status]));

  return options.catalog.map((job) => {
    const status = statusesByName.get(job.name) ?? null;
    const health = classifyJobHealth({
      status,
      cadence: job.profile.cadence,
      now: options.now,
      intervalOverdueGraceMs: options.intervalOverdueGraceMs,
      dailyOverdueGraceMs: options.dailyOverdueGraceMs,
    });

    return {
      name: job.name,
      description: job.description,
      profile: job.profile,
      health: health.health,
      lastStatus: status?.lastStatus ?? null,
      lastFinishedAt: status?.lastFinishedAt ?? null,
      lastSucceededAt: status?.lastSucceededAt ?? null,
      nextScheduledFor: status?.nextScheduledFor ?? null,
      errorSummary: status?.errorSummary ?? null,
      note: health.note,
    };
  });
}

export function classifyJobHealth(options: {
  status: JobStatus | null;
  cadence: SchedulerJobCadence;
  now: Date;
  intervalOverdueGraceMs?: number;
  dailyOverdueGraceMs?: number;
}): { health: SchedulerMonitorHealth; note: string } {
  if (options.status === null) {
    return {
      health: "unknown",
      note: "no job_status row yet",
    };
  }

  const graceMs = options.cadence.kind === "interval"
    ? options.intervalOverdueGraceMs ?? 120_000
    : options.dailyOverdueGraceMs ?? 7_200_000;
  const overdueByMs = options.status.nextScheduledFor === null
    ? 0
    : options.now.getTime() - options.status.nextScheduledFor.getTime();

  if (options.status.nextScheduledFor !== null && overdueByMs > graceMs) {
    return {
      health: "fail",
      note: `overdue by ${formatDuration(overdueByMs)}`,
    };
  }

  if (options.status.lastStatus === "failed") {
    return {
      health: "fail",
      note: options.status.errorSummary ?? "last run failed",
    };
  }

  if (options.status.lastStatus === "partial") {
    return {
      health: "warn",
      note: options.status.errorSummary ?? "last run partially succeeded",
    };
  }

  if (options.status.lastStatus === "skipped") {
    return {
      health: "warn",
      note: options.status.errorSummary ?? "last run skipped",
    };
  }

  return {
    health: "ok",
    note: "last run succeeded",
  };
}

function dailyCadence(input: {
  hour: number;
  minute: number;
  skipWeekends: boolean;
}): SchedulerJobCadence {
  return {
    kind: "daily-kst",
    hour: input.hour,
    minute: input.minute,
    skipWeekends: input.skipWeekends,
  };
}

function parseInvestorFlowMarkets(value: string): InvestorFlowMarket[] {
  const markets = value
    .split(",")
    .map((market) => market.trim().toUpperCase())
    .filter((market) => market.length > 0);

  if (markets.length === 0) {
    throw new Error("INVESTOR_FLOW_INGEST_MARKETS must include KOSPI or KOSDAQ.");
  }

  const uniqueMarkets = [...new Set(markets)];
  for (const market of uniqueMarkets) {
    if (market !== "KOSPI" && market !== "KOSDAQ") {
      throw new Error("INVESTOR_FLOW_INGEST_MARKETS must include only KOSPI or KOSDAQ.");
    }
  }

  return uniqueMarkets as InvestorFlowMarket[];
}

function parseRunAtKst(value: string, name: string): { hour: number; minute: number } {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) {
    throw new Error(`${name} must be HH:MM: ${value}`);
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`${name} is out of range: ${value}`);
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

function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 60) {
    return `${Math.max(1, totalMinutes)}m`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}
