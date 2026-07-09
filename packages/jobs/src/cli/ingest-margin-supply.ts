import {
  DrizzleIndicatorObservationRepository,
  DrizzleJobRunRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import {
  FreeSisHttpMarginSupplyProvider,
  FreeSisRowsFileMarginSupplyProvider,
  FreeSisTextFilesMarginSupplyProvider,
} from "../job-handlers/margin-supply/freesis-file-provider.js";
import { ingestMarginSupply } from "../job-handlers/margin-supply/ingest-margin-supply.js";

const rowsFilePath = process.env.FREESIS_MARGIN_SUPPLY_ROWS_PATH;
const stockFundsTextPath = process.env.FREESIS_STOCK_FUNDS_TEXT_PATH;
const creditBalanceTextPath = process.env.FREESIS_CREDIT_BALANCE_TEXT_PATH;
const useHttpProvider = process.env.FREESIS_MARGIN_SUPPLY_HTTP === "1";

if (!useHttpProvider && !rowsFilePath && (!stockFundsTextPath || !creditBalanceTextPath)) {
  console.error(
    "FREESIS_MARGIN_SUPPLY_HTTP=1, FREESIS_MARGIN_SUPPLY_ROWS_PATH, or both FREESIS_STOCK_FUNDS_TEXT_PATH and FREESIS_CREDIT_BALANCE_TEXT_PATH are required.",
  );
  process.exit(1);
}

const pool = createPool();
const db = createDbClient(pool);
const provider = createProvider();

try {
  const summary = await ingestMarginSupply({
    observationRepository: new DrizzleIndicatorObservationRepository(db),
    jobRunRepository: new DrizzleJobRunRepository(db),
    provider,
  });

  console.log(JSON.stringify(summary, null, 2));

  if (summary.status === "failed") {
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}

function createProvider() {
  if (useHttpProvider) {
    return new FreeSisHttpMarginSupplyProvider();
  }

  if (rowsFilePath) {
    return new FreeSisRowsFileMarginSupplyProvider(rowsFilePath);
  }

  if (stockFundsTextPath && creditBalanceTextPath) {
    return new FreeSisTextFilesMarginSupplyProvider(stockFundsTextPath, creditBalanceTextPath);
  }

  throw new Error("FreeSIS margin supply provider configuration is missing.");
}
