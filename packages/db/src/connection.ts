import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

export const defaultDatabaseUrl = "postgres://peak:peak@localhost:55432/peak_detective_dev";

export type DbClient = ReturnType<typeof createDbClient>;

export function createPool(connectionString = process.env.DATABASE_URL ?? defaultDatabaseUrl) {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required");
  }

  return new pg.Pool({ connectionString });
}

export function createDbClient(pool: pg.Pool) {
  return drizzle(pool, { schema });
}
