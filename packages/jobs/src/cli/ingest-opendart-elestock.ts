import {
  DrizzleInsiderTransactionRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  createOpenDartElestockProviderClient,
  defaultOpenDartSemiconductorIssuers,
} from "@peak-detective/insider-trades";
import { ingestOpenDartElestock } from "../job-handlers/insider-trades/ingest-opendart-elestock.js";

const pool = createPool();
const db = createDbClient(pool);

try {
  const summary = await ingestOpenDartElestock({
    insiderTransactionRepository: new DrizzleInsiderTransactionRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    providerClient: createOpenDartElestockProviderClient({
      apiKey: process.env.OPENDART_API_KEY,
    }),
  }, {
    issuers: defaultOpenDartSemiconductorIssuers,
  });

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
