import type { JobRunStatus } from "@peak-detective/core";

export type SchedulerJobStatus = Exclude<JobRunStatus, "running">;

export interface SchedulerJobResult {
  jobRunId: string | null;
  status: SchedulerJobStatus;
  processedCount: number;
  errorSummary: string | null;
  metadata?: Record<string, unknown>;
  startedAt: Date;
  finishedAt: Date;
}

export interface SchedulerJobContext {
  scheduledFor: Date;
  startedAt: Date;
}

export type SchedulerJobCategory = "data-ingest" | "cache-warm" | "maintenance";
export type SchedulerJobStorage = "postgres" | "valkey" | "none";

export type SchedulerJobCadence =
  | {
      kind: "interval";
      intervalMs: number;
    }
  | {
      kind: "daily-kst";
      hour: number;
      minute: number;
      skipWeekends: boolean;
    };

export interface SchedulerJobProfile {
  domain: "market-baselines" | "investor-flows" | "insider-trades" | "operations";
  category: SchedulerJobCategory;
  source: string;
  storage: SchedulerJobStorage;
  cadence: SchedulerJobCadence;
  freshnessPolicy: string;
}

export interface SchedulerJob {
  name: string;
  description: string;
  profile: SchedulerJobProfile;
  priority: number;
  runImmediately?: boolean;
  nextRunAfter(after: Date): Date;
  run(context: SchedulerJobContext): Promise<SchedulerJobResult>;
}

export interface SchedulerState {
  nextRuns: Map<string, Date>;
}

export interface SchedulerLockStore {
  runExclusive<T>(
    key: string,
    run: () => Promise<T>,
  ): Promise<
    | {
        locked: true;
        result: T;
      }
    | {
        locked: false;
      }
  >;
}

export interface SchedulerStatusRecorder {
  recordFinished(input: SchedulerRecordFinishedInput): Promise<void>;
  recordSkipped(input: SchedulerRecordSkippedInput): Promise<SchedulerJobResult>;
  recordException(input: SchedulerRecordExceptionInput): Promise<SchedulerJobResult>;
}

export interface SchedulerRecordFinishedInput {
  job: SchedulerJob;
  result: SchedulerJobResult;
  scheduledFor: Date;
  nextScheduledFor: Date;
}

export interface SchedulerRecordSkippedInput {
  job: SchedulerJob;
  scheduledFor: Date;
  startedAt: Date;
  finishedAt: Date;
  nextScheduledFor: Date;
  reason: string;
}

export interface SchedulerRecordExceptionInput {
  job: SchedulerJob;
  scheduledFor: Date;
  startedAt: Date;
  finishedAt: Date;
  nextScheduledFor: Date;
  error: unknown;
}

export interface RunDueJobsOnceOptions {
  jobs: SchedulerJob[];
  state: SchedulerState;
  now: Date;
  lockStore: SchedulerLockStore;
  statusRecorder: SchedulerStatusRecorder;
}

export interface SchedulerRunSummary {
  jobName: string;
  scheduledFor: Date;
  nextScheduledFor: Date;
  result: SchedulerJobResult;
}

export function createSchedulerState(jobs: SchedulerJob[], now: Date): SchedulerState {
  return {
    nextRuns: new Map(
      jobs.map((job) => [
        job.name,
        job.runImmediately === true ? now : job.nextRunAfter(now),
      ]),
    ),
  };
}

export function getDueJobs(
  jobs: SchedulerJob[],
  state: SchedulerState,
  now: Date,
): Array<{ job: SchedulerJob; scheduledFor: Date }> {
  return jobs
    .map((job) => ({
      job,
      scheduledFor: state.nextRuns.get(job.name) ?? job.nextRunAfter(now),
    }))
    .filter((entry) => entry.scheduledFor <= now)
    .sort((left, right) => {
      const priorityDelta = left.job.priority - right.job.priority;
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return jobs.indexOf(left.job) - jobs.indexOf(right.job);
    });
}

export function getNextScheduledFor(state: SchedulerState): Date | null {
  let next: Date | null = null;

  for (const scheduledFor of state.nextRuns.values()) {
    if (next === null || scheduledFor < next) {
      next = scheduledFor;
    }
  }

  return next;
}

export async function runDueJobsOnce(options: RunDueJobsOnceOptions): Promise<SchedulerRunSummary[]> {
  const summaries: SchedulerRunSummary[] = [];
  const dueJobs = getDueJobs(options.jobs, options.state, options.now);

  for (const { job, scheduledFor } of dueJobs) {
    const startedAt = new Date();
    const nextScheduledFor = job.nextRunAfter(scheduledFor);

    const lockResult = await options.lockStore.runExclusive(job.name, async () => {
      try {
        return await job.run({ scheduledFor, startedAt });
      } catch (error) {
        return await options.statusRecorder.recordException({
          job,
          scheduledFor,
          startedAt,
          finishedAt: new Date(),
          nextScheduledFor,
          error,
        });
      }
    });

    const result = lockResult.locked
      ? lockResult.result
      : await options.statusRecorder.recordSkipped({
          job,
          scheduledFor,
          startedAt,
          finishedAt: new Date(),
          nextScheduledFor,
          reason: "lock_not_acquired",
        });

    await options.statusRecorder.recordFinished({
      job,
      result,
      scheduledFor,
      nextScheduledFor,
    });

    options.state.nextRuns.set(job.name, nextScheduledFor);
    summaries.push({
      jobName: job.name,
      scheduledFor,
      nextScheduledFor,
      result,
    });
  }

  return summaries;
}
