import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { createDbClient, createPool } from "./connection.ts";

const pool = createPool();
const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));

try {
  await migrate(createDbClient(pool), { migrationsFolder });
} finally {
  await pool.end();
}
