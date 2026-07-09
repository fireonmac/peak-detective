import type { SchedulerJob } from "./scheduler.js";

export function createSchedulerJobRegistry(jobs: SchedulerJob[]): SchedulerJob[] {
  assertUniqueJobNames(jobs);
  return [...jobs];
}

function assertUniqueJobNames(jobs: SchedulerJob[]): void {
  const seen = new Set<string>();

  for (const job of jobs) {
    if (seen.has(job.name)) {
      throw new Error(`Duplicate scheduler job name: ${job.name}`);
    }

    seen.add(job.name);
  }
}
