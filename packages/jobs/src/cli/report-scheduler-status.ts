import { DrizzleJobStatusRepository, createDbClient, createPool } from "@peak-detective/db";
import {
  buildSchedulerStatusReport,
  createSchedulerStatusCatalog,
  type SchedulerStatusReportRow,
} from "../scheduler/scheduler-status.js";

const args = new Set(process.argv.slice(2));
const outputJson = args.has("--json");
const failOnUnhealthy = args.has("--fail-on-unhealthy");

const pool = createPool();
const db = createDbClient(pool);
const repository = new DrizzleJobStatusRepository(db);

try {
  const statuses = await repository.listJobStatuses();
  const rows = buildSchedulerStatusReport({
    catalog: createSchedulerStatusCatalog(process.env),
    statuses,
    now: new Date(),
    intervalOverdueGraceMs: parseOptionalSeconds(
      process.env.SCHEDULER_STATUS_INTERVAL_GRACE_SECONDS,
      "SCHEDULER_STATUS_INTERVAL_GRACE_SECONDS",
    ),
    dailyOverdueGraceMs: parseOptionalMinutes(
      process.env.SCHEDULER_STATUS_DAILY_GRACE_MINUTES,
      "SCHEDULER_STATUS_DAILY_GRACE_MINUTES",
    ),
  });

  if (outputJson) {
    console.log(JSON.stringify({ generatedAt: new Date().toISOString(), jobs: rows.map(toJsonRow) }, null, 2));
  } else {
    console.log(formatSchedulerStatusTable(rows));
  }

  if (failOnUnhealthy && rows.some((row) => row.health === "fail" || row.health === "unknown")) {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}

function toJsonRow(row: SchedulerStatusReportRow) {
  return {
    ...row,
    lastFinishedAt: row.lastFinishedAt?.toISOString() ?? null,
    lastSucceededAt: row.lastSucceededAt?.toISOString() ?? null,
    nextScheduledFor: row.nextScheduledFor?.toISOString() ?? null,
  };
}

function formatSchedulerStatusTable(rows: SchedulerStatusReportRow[]): string {
  const tableRows = rows.map((row) => ({
    health: row.health.toUpperCase(),
    job: row.name,
    last: row.lastStatus ?? "-",
    lastFinished: row.lastFinishedAt?.toISOString() ?? "-",
    next: row.nextScheduledFor?.toISOString() ?? "-",
    note: row.note,
  }));
  const headers = {
    health: "HEALTH",
    job: "JOB",
    last: "LAST",
    lastFinished: "LAST_FINISHED",
    next: "NEXT_SCHEDULED",
    note: "NOTE",
  };
  const widths = {
    health: columnWidth(headers.health, tableRows.map((row) => row.health)),
    job: columnWidth(headers.job, tableRows.map((row) => row.job)),
    last: columnWidth(headers.last, tableRows.map((row) => row.last)),
    lastFinished: columnWidth(headers.lastFinished, tableRows.map((row) => row.lastFinished)),
    next: columnWidth(headers.next, tableRows.map((row) => row.next)),
  };

  return [
    [
      headers.health.padEnd(widths.health),
      headers.job.padEnd(widths.job),
      headers.last.padEnd(widths.last),
      headers.lastFinished.padEnd(widths.lastFinished),
      headers.next.padEnd(widths.next),
      headers.note,
    ].join("  "),
    ...tableRows.map((row) => [
      row.health.padEnd(widths.health),
      row.job.padEnd(widths.job),
      row.last.padEnd(widths.last),
      row.lastFinished.padEnd(widths.lastFinished),
      row.next.padEnd(widths.next),
      row.note,
    ].join("  ")),
  ].join("\n");
}

function columnWidth(header: string, values: string[]): number {
  return Math.max(header.length, ...values.map((value) => value.length));
}

function parseOptionalSeconds(value: string | undefined, name: string): number | undefined {
  const parsed = parseOptionalPositiveInteger(value, name);
  return parsed === undefined ? undefined : parsed * 1000;
}

function parseOptionalMinutes(value: string | undefined, name: string): number | undefined {
  const parsed = parseOptionalPositiveInteger(value, name);
  return parsed === undefined ? undefined : parsed * 60_000;
}

function parseOptionalPositiveInteger(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}
