import { withPgAdvisoryLock } from "@peak-detective/db";
import type { createPool } from "@peak-detective/db";
import type { SchedulerLockStore } from "../scheduler/scheduler.js";

export class PgSchedulerLockStore implements SchedulerLockStore {
  constructor(private readonly pool: ReturnType<typeof createPool>) {}

  async runExclusive<T>(key: string, run: () => Promise<T>) {
    return withPgAdvisoryLock(this.pool, `scheduler:${key}`, run);
  }
}
