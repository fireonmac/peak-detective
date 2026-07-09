import { expect, test } from "vitest";
import {
  createSchedulerState,
  runDueJobsOnce,
  type SchedulerJob,
  type SchedulerJobProfile,
  type SchedulerJobResult,
  type SchedulerLockStore,
  type SchedulerRecordExceptionInput,
  type SchedulerRecordFinishedInput,
  type SchedulerRecordSkippedInput,
  type SchedulerStatusRecorder,
} from "../src/scheduler/scheduler.js";

test("runs due jobs sequentially by priority and records next schedules", async () => {
  const calls: string[] = [];
  const now = new Date("2026-07-09T00:00:00.000Z");
  const jobs = [
    createFakeJob("second", 20, calls),
    createFakeJob("first", 10, calls),
  ];
  const state = createSchedulerState(jobs, now);
  const recorder = new InMemoryStatusRecorder();

  const summaries = await runDueJobsOnce({
    jobs,
    state,
    now,
    lockStore: new AlwaysLockedStore(),
    statusRecorder: recorder,
  });

  expect(calls).toEqual(["first", "second"]);
  expect(summaries.map((summary) => summary.jobName)).toEqual(["first", "second"]);
  expect(state.nextRuns.get("first")?.toISOString()).toBe("2026-07-09T00:01:00.000Z");
  expect(recorder.finished.map((entry) => entry.job.name)).toEqual(["first", "second"]);
  expect(recorder.finished[0]?.job.profile).toEqual(fakeJobProfile);
});

test("records skipped run when a due job lock is held elsewhere", async () => {
  const calls: string[] = [];
  const now = new Date("2026-07-09T00:00:00.000Z");
  const jobs = [createFakeJob("locked-job", 10, calls)];
  const state = createSchedulerState(jobs, now);
  const recorder = new InMemoryStatusRecorder();

  const summaries = await runDueJobsOnce({
    jobs,
    state,
    now,
    lockStore: new NeverLockedStore(),
    statusRecorder: recorder,
  });

  expect(calls).toEqual([]);
  expect(summaries[0]?.result.status).toBe("skipped");
  expect(recorder.skipped).toHaveLength(1);
  expect(recorder.finished[0]?.result.status).toBe("skipped");
});

function createFakeJob(name: string, priority: number, calls: string[]): SchedulerJob {
  return {
    name,
    description: name,
    profile: fakeJobProfile,
    priority,
    runImmediately: true,
    nextRunAfter: (after) => new Date(after.getTime() + 60_000),
    run: async ({ startedAt }) => {
      calls.push(name);
      return {
        jobRunId: `${name}-run`,
        status: "succeeded",
        processedCount: 1,
        errorSummary: null,
        startedAt,
        finishedAt: new Date(startedAt.getTime() + 1000),
      };
    },
  };
}

const fakeJobProfile: SchedulerJobProfile = {
  domain: "operations",
  category: "maintenance",
  source: "test",
  storage: "none",
  cadence: {
    kind: "interval",
    intervalMs: 60_000,
  },
  freshnessPolicy: "test",
};

class AlwaysLockedStore implements SchedulerLockStore {
  async runExclusive<T>(_key: string, run: () => Promise<T>) {
    return {
      locked: true as const,
      result: await run(),
    };
  }
}

class NeverLockedStore implements SchedulerLockStore {
  async runExclusive() {
    return {
      locked: false as const,
    };
  }
}

class InMemoryStatusRecorder implements SchedulerStatusRecorder {
  readonly finished: SchedulerRecordFinishedInput[] = [];
  readonly skipped: SchedulerRecordSkippedInput[] = [];
  readonly exceptions: SchedulerRecordExceptionInput[] = [];

  async recordFinished(input: SchedulerRecordFinishedInput): Promise<void> {
    this.finished.push(input);
  }

  async recordSkipped(input: SchedulerRecordSkippedInput): Promise<SchedulerJobResult> {
    this.skipped.push(input);
    return {
      jobRunId: `${input.job.name}-skipped-run`,
      status: "skipped",
      processedCount: 0,
      errorSummary: input.reason,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
    };
  }

  async recordException(input: SchedulerRecordExceptionInput): Promise<SchedulerJobResult> {
    this.exceptions.push(input);
    return {
      jobRunId: `${input.job.name}-failed-run`,
      status: "failed",
      processedCount: 0,
      errorSummary: "exception",
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
    };
  }
}
