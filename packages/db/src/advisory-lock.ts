import type pg from "pg";

export type AdvisoryLockResult<T> =
  | {
      locked: true;
      result: T;
    }
  | {
      locked: false;
    };

export async function withPgAdvisoryLock<T>(
  pool: pg.Pool,
  key: string,
  run: () => Promise<T>,
): Promise<AdvisoryLockResult<T>> {
  const client = await pool.connect();

  try {
    const lockResult = await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked",
      [key],
    );
    const locked = lockResult.rows[0]?.locked === true;
    if (!locked) {
      return { locked: false };
    }

    try {
      return {
        locked: true,
        result: await run(),
      };
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtextextended($1, 0))", [key]);
    }
  } finally {
    client.release();
  }
}
