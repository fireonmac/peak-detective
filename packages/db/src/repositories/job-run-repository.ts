import type {
  FinishJobRunInput,
  JobRun,
  JobRunRepository,
  StartJobRunInput,
} from "@peak-detective/core";
import { eq } from "drizzle-orm";
import type { DbClient } from "../connection.ts";
import { jobRuns } from "../schema.ts";

export class DrizzleJobRunRepository implements JobRunRepository {
  constructor(private readonly db: DbClient) {}

  async startJobRun(input: StartJobRunInput): Promise<JobRun> {
    const [run] = await this.db
      .insert(jobRuns)
      .values({
        kind: input.kind,
        target: input.target ?? null,
        scheduledFor: input.scheduledFor ?? null,
        status: "running",
        metadata: input.metadata ?? {},
      })
      .returning();

    return toCoreJobRun(run);
  }

  async finishJobRun(input: FinishJobRunInput): Promise<JobRun> {
    const [run] = await this.db
      .update(jobRuns)
      .set({
        finishedAt: input.finishedAt ?? new Date(),
        status: input.status,
        processedCount: String(input.processedCount),
        errorSummary: input.errorSummary ?? null,
        metadata: input.metadata ?? {},
      })
      .where(eq(jobRuns.id, input.id))
      .returning();

    if (run === undefined) {
      throw new Error(`Job run not found: ${input.id}`);
    }

    return toCoreJobRun(run);
  }
}

function toCoreJobRun(row: typeof jobRuns.$inferSelect): JobRun {
  return {
    id: row.id,
    kind: row.kind,
    target: row.target,
    scheduledFor: row.scheduledFor,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    status: row.status,
    processedCount: Number(row.processedCount),
    errorSummary: row.errorSummary,
    metadata: row.metadata as Record<string, unknown>,
  };
}
