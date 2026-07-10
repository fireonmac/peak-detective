import type {
  JobRunStatus,
  JobStatus,
  UpsertJobStatusInput,
} from "@peak-detective/core";
import { and, asc, isNotNull, lt, sql } from "drizzle-orm";
import type { DbClient } from "../connection.ts";
import { jobRuns, jobStatuses } from "../schema.ts";

export class DrizzleJobStatusRepository {
  constructor(private readonly db: DbClient) {}

  async listJobStatuses(): Promise<JobStatus[]> {
    const rows = await this.db
      .select()
      .from(jobStatuses)
      .orderBy(asc(jobStatuses.jobName));

    return rows.map(toCoreJobStatus);
  }

  async upsertJobStatus(input: UpsertJobStatusInput): Promise<JobStatus> {
    const lastFinishedAt = input.lastFinishedAt ?? null;
    const [status] = await this.db
      .insert(jobStatuses)
      .values({
        jobName: input.jobName,
        lastRunId: input.lastRunId ?? null,
        lastStatus: input.lastStatus,
        lastScheduledFor: input.lastScheduledFor ?? null,
        lastStartedAt: input.lastStartedAt ?? null,
        lastFinishedAt,
        lastSucceededAt: input.lastStatus === "succeeded" ? lastFinishedAt : null,
        lastFailedAt: input.lastStatus === "failed" ? lastFinishedAt : null,
        nextScheduledFor: input.nextScheduledFor ?? null,
        errorSummary: input.errorSummary ?? null,
        metadata: input.metadata ?? {},
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: jobStatuses.jobName,
        set: {
          lastRunId: input.lastRunId ?? null,
          lastStatus: input.lastStatus,
          lastScheduledFor: input.lastScheduledFor ?? null,
          lastStartedAt: input.lastStartedAt ?? null,
          lastFinishedAt,
          lastSucceededAt: sql`case when ${input.lastStatus} = 'succeeded' then ${lastFinishedAt} else ${jobStatuses.lastSucceededAt} end`,
          lastFailedAt: sql`case when ${input.lastStatus} = 'failed' then ${lastFinishedAt} else ${jobStatuses.lastFailedAt} end`,
          nextScheduledFor: input.nextScheduledFor ?? null,
          errorSummary: input.errorSummary ?? null,
          metadata: input.metadata ?? {},
          updatedAt: new Date(),
        },
      })
      .returning();

    return toCoreJobStatus(status);
  }

  async deleteFinishedJobRunsBefore(expiresBefore: Date): Promise<number> {
    const deleted = await this.db
      .delete(jobRuns)
      .where(and(isNotNull(jobRuns.finishedAt), lt(jobRuns.finishedAt, expiresBefore)))
      .returning({ id: jobRuns.id });

    return deleted.length;
  }
}

function toCoreJobStatus(row: typeof jobStatuses.$inferSelect): JobStatus {
  return {
    jobName: row.jobName,
    lastRunId: row.lastRunId,
    lastStatus: toTerminalStatus(row.lastStatus),
    lastScheduledFor: row.lastScheduledFor,
    lastStartedAt: row.lastStartedAt,
    lastFinishedAt: row.lastFinishedAt,
    lastSucceededAt: row.lastSucceededAt,
    lastFailedAt: row.lastFailedAt,
    nextScheduledFor: row.nextScheduledFor,
    errorSummary: row.errorSummary,
    metadata: row.metadata as Record<string, unknown>,
    updatedAt: row.updatedAt,
  };
}

function toTerminalStatus(status: JobRunStatus): Exclude<JobRunStatus, "running"> {
  if (status === "running") {
    throw new Error("job_status.last_status cannot be running.");
  }

  return status;
}
