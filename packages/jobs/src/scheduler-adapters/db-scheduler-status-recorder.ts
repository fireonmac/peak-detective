import type {
  JobRunRepository,
  UpsertJobStatusInput,
} from "@peak-detective/core";
import type { DrizzleJobStatusRepository } from "@peak-detective/db";
import type {
  SchedulerJobResult,
  SchedulerJobProfile,
  SchedulerRecordExceptionInput,
  SchedulerRecordFinishedInput,
  SchedulerRecordSkippedInput,
  SchedulerStatusRecorder,
} from "../scheduler/scheduler.js";

export class DbSchedulerStatusRecorder implements SchedulerStatusRecorder {
  constructor(
    private readonly jobRunRepository: JobRunRepository,
    private readonly jobStatusRepository: DrizzleJobStatusRepository,
  ) {}

  async recordFinished(input: SchedulerRecordFinishedInput): Promise<void> {
    await this.jobStatusRepository.upsertJobStatus(toJobStatusInput({
      jobName: input.job.name,
      result: input.result,
      scheduledFor: input.scheduledFor,
      nextScheduledFor: input.nextScheduledFor,
      jobProfile: input.job.profile,
    }));
  }

  async recordSkipped(input: SchedulerRecordSkippedInput): Promise<SchedulerJobResult> {
    const run = await this.jobRunRepository.startJobRun({
      kind: input.job.name,
      scheduledFor: input.scheduledFor,
      metadata: {
        schedulerStatus: "skipped",
        reason: input.reason,
        jobProfile: input.job.profile,
      },
    });
    const finished = await this.jobRunRepository.finishJobRun({
      id: run.id,
      status: "skipped",
      processedCount: 0,
      errorSummary: input.reason,
      metadata: {
        schedulerStatus: "skipped",
        reason: input.reason,
        jobProfile: input.job.profile,
      },
      finishedAt: input.finishedAt,
    });

    return {
      jobRunId: finished.id,
      status: "skipped",
      processedCount: 0,
      errorSummary: input.reason,
      metadata: finished.metadata,
      startedAt: finished.startedAt,
      finishedAt: finished.finishedAt ?? input.finishedAt,
    };
  }

  async recordException(input: SchedulerRecordExceptionInput): Promise<SchedulerJobResult> {
    const message = input.error instanceof Error ? input.error.message : String(input.error);
    const run = await this.jobRunRepository.startJobRun({
      kind: input.job.name,
      scheduledFor: input.scheduledFor,
      metadata: {
        schedulerStatus: "failed",
        reason: "scheduler_exception",
        jobProfile: input.job.profile,
      },
    });
    const finished = await this.jobRunRepository.finishJobRun({
      id: run.id,
      status: "failed",
      processedCount: 0,
      errorSummary: message,
      metadata: {
        schedulerStatus: "failed",
        reason: "scheduler_exception",
        message,
        jobProfile: input.job.profile,
      },
      finishedAt: input.finishedAt,
    });

    return {
      jobRunId: finished.id,
      status: "failed",
      processedCount: 0,
      errorSummary: message,
      metadata: finished.metadata,
      startedAt: finished.startedAt,
      finishedAt: finished.finishedAt ?? input.finishedAt,
    };
  }
}

function toJobStatusInput(input: {
  jobName: string;
  result: SchedulerJobResult;
  scheduledFor: Date;
  nextScheduledFor: Date;
  jobProfile: SchedulerJobProfile;
}): UpsertJobStatusInput {
  return {
    jobName: input.jobName,
    lastRunId: input.result.jobRunId,
    lastStatus: input.result.status,
    lastScheduledFor: input.scheduledFor,
    lastStartedAt: input.result.startedAt,
    lastFinishedAt: input.result.finishedAt,
    nextScheduledFor: input.nextScheduledFor,
    errorSummary: input.result.errorSummary,
    metadata: {
      jobProfile: input.jobProfile,
      processedCount: input.result.processedCount,
      ...input.result.metadata,
    },
  };
}
