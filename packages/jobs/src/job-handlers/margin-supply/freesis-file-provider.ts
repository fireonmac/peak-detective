import { readFile } from "node:fs/promises";
import {
  normalizeFreeSisMarginLeveragePoints,
  type FreeSisTableRow,
  type KoreaMarginMarket,
  type MarginSupplyMapSource,
} from "@peak-detective/market-baselines";
import {
  freeSisCreditBalanceSourceUrl,
  freeSisStockFundsSourceUrl,
  type MarginSupplyLeverageProvider,
} from "./ingest-margin-supply.js";
import { parseFreeSisGridText } from "./freesis-grid-text.js";

export interface FreeSisMarginSupplyRowsFile {
  stockFundsRows: string[][];
  creditBalanceRows: string[][];
}

export class FreeSisRowsFileMarginSupplyProvider implements MarginSupplyLeverageProvider {
  constructor(private readonly filePath: string) {}

  async fetchLeveragePoints({ market, receivedAt }: { market: KoreaMarginMarket; receivedAt: Date }) {
    const payload = parseRowsFile(await readFile(this.filePath, "utf8"));
    const points = normalizeFreeSisMarginLeveragePoints({
      market,
      stockFundsRows: toRows(payload.stockFundsRows),
      creditBalanceRows: toRows(payload.creditBalanceRows),
    });
    const receivedAtIso = receivedAt.toISOString();

    if (points.length === 0) {
      throw new Error("FreeSIS rows file did not contain margin supply points.");
    }

    return {
      source: {
        provider: "kofia-freesis-file",
        providerLabel: "FreeSIS",
        sourceUrl: `${freeSisStockFundsSourceUrl} / ${freeSisCreditBalanceSourceUrl}`,
        observedAt: points.at(-1)?.observedAt ?? null,
        receivedAt: receivedAtIso,
        status: "live",
      } satisfies MarginSupplyMapSource,
      points,
    };
  }
}

export class FreeSisTextFilesMarginSupplyProvider implements MarginSupplyLeverageProvider {
  constructor(
    private readonly stockFundsTextPath: string,
    private readonly creditBalanceTextPath: string,
  ) {}

  async fetchLeveragePoints({ market, receivedAt }: { market: KoreaMarginMarket; receivedAt: Date }) {
    const [stockFundsText, creditBalanceText] = await Promise.all([
      readFile(this.stockFundsTextPath, "utf8"),
      readFile(this.creditBalanceTextPath, "utf8"),
    ]);
    const points = normalizeFreeSisMarginLeveragePoints({
      market,
      stockFundsRows: toRows(parseFreeSisGridText(stockFundsText, "stock-funds")),
      creditBalanceRows: toRows(parseFreeSisGridText(creditBalanceText, "credit-balance")),
    });
    const receivedAtIso = receivedAt.toISOString();

    if (points.length === 0) {
      throw new Error("FreeSIS text files did not contain margin supply points.");
    }

    return {
      source: {
        provider: "kofia-freesis-text-file",
        providerLabel: "FreeSIS",
        sourceUrl: `${freeSisStockFundsSourceUrl} / ${freeSisCreditBalanceSourceUrl}`,
        observedAt: points.at(-1)?.observedAt ?? null,
        receivedAt: receivedAtIso,
        status: "live",
      } satisfies MarginSupplyMapSource,
      points,
    };
  }
}

export class FreeSisHttpMarginSupplyProvider implements MarginSupplyLeverageProvider {
  constructor(
    private readonly options: {
      fetchImpl?: typeof fetch;
      years?: number;
    } = {},
  ) {}

  async fetchLeveragePoints({ market, receivedAt }: { market: KoreaMarginMarket; receivedAt: Date }) {
    const fetchImpl = this.options.fetchImpl ?? fetch;
    const latestDate = await fetchFreeSisLatestDailyDate(fetchImpl);
    const startDate = subtractYears(latestDate, this.options.years ?? 5);
    const [stockFundsRows, creditBalanceRows] = await Promise.all([
      fetchFreeSisServiceRows({
        fetchImpl,
        serviceObjectName: "STATSCU0100000060BO",
        startDate,
        endDate: latestDate,
        columns: 7,
      }),
      fetchFreeSisServiceRows({
        fetchImpl,
        serviceObjectName: "STATSCU0100000070BO",
        startDate,
        endDate: latestDate,
        columns: 9,
      }),
    ]);
    const points = normalizeFreeSisMarginLeveragePoints({
      market,
      stockFundsRows: toRows(stockFundsRows),
      creditBalanceRows: toRows(creditBalanceRows),
    });
    const receivedAtIso = receivedAt.toISOString();

    if (points.length === 0) {
      throw new Error("FreeSIS HTTP provider did not contain margin supply points.");
    }

    return {
      source: {
        provider: "kofia-freesis-http",
        providerLabel: "FreeSIS",
        sourceUrl: `${freeSisStockFundsSourceUrl} / ${freeSisCreditBalanceSourceUrl}`,
        observedAt: points.at(-1)?.observedAt ?? null,
        receivedAt: receivedAtIso,
        status: "live",
      } satisfies MarginSupplyMapSource,
      points,
    };
  }
}

function parseRowsFile(value: string): FreeSisMarginSupplyRowsFile {
  const parsed: unknown = JSON.parse(value);

  if (
    !isRowsFile(parsed)
  ) {
    throw new Error("FreeSIS rows file must contain stockFundsRows and creditBalanceRows arrays.");
  }

  return parsed;
}

function isRowsFile(value: unknown): value is FreeSisMarginSupplyRowsFile {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return isStringTable(candidate.stockFundsRows) && isStringTable(candidate.creditBalanceRows);
}

function isStringTable(value: unknown): value is string[][] {
  return Array.isArray(value) && value.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === "string"));
}

function toRows(rows: string[][]): FreeSisTableRow[] {
  return rows.map((cells) => ({ cells }));
}

async function fetchFreeSisLatestDailyDate(fetchImpl: typeof fetch): Promise<string> {
  const payload = await postFreeSisJson<FreeSisMetadataPayload>(fetchImpl, "/meta/getSrvData.do", {
    dmSearchData: {
      strSvrId: "STATSCU0100000060",
      strDivId: "MSIS10000000000000",
      app_peron_yn: "Y",
      language_gb: "KOR",
      strGetCode: "N",
    },
  });
  const latestDate = payload.dsLatestDate?.find((row) => row.TMPV1 === "RD")?.TMPV2;

  if (typeof latestDate !== "string" || !/^\d{8}$/.test(latestDate)) {
    throw new Error("FreeSIS latest daily date was missing.");
  }

  return latestDate;
}

async function fetchFreeSisServiceRows({
  columns,
  endDate,
  fetchImpl,
  serviceObjectName,
  startDate,
}: {
  columns: number;
  endDate: string;
  fetchImpl: typeof fetch;
  serviceObjectName: string;
  startDate: string;
}): Promise<string[][]> {
  const payload = await postFreeSisJson<FreeSisGridPayload>(fetchImpl, "/meta/getMetaDataList.do", {
    dmSearch: {
      tmpV1: "D",
      tmpV40: "01",
      tmpV45: startDate,
      tmpV46: endDate,
      OBJ_NM: serviceObjectName,
    },
  });

  return (payload.ds1 ?? [])
    .map((row) => toGridRow(row, columns))
    .filter((row): row is string[] => row !== null)
    .sort((a, b) => a[0].localeCompare(b[0]));
}

async function postFreeSisJson<T>(
  fetchImpl: typeof fetch,
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetchImpl(`https://freesis.kofia.or.kr${path}`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      referer: "https://freesis.kofia.or.kr/stat/FreeSIS.do",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`FreeSIS request failed with HTTP ${response.status}.`);
  }

  return (await response.json()) as T;
}

function toGridRow(row: Record<string, unknown>, columns: number): string[] | null {
  const observedAt = formatFreeSisCompactDate(row.TMPV1);
  if (observedAt === null) {
    return null;
  }

  const cells = [observedAt];
  for (let index = 2; index <= columns; index += 1) {
    cells.push(formatFreeSisWonValue(row[`TMPV${index}`]));
  }

  return cells;
}

function formatFreeSisCompactDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{8}$/.test(value)) {
    return null;
  }

  return `${value.slice(0, 4)}/${value.slice(4, 6)}/${value.slice(6, 8)}`;
}

function formatFreeSisWonValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value / 1_000_000) : "-";
  }

  if (typeof value === "string") {
    const numeric = Number(value.replaceAll(",", ""));
    return Number.isFinite(numeric) ? String(numeric / 1_000_000) : value;
  }

  return "-";
}

function subtractYears(compactDate: string, years: number): string {
  const year = Number(compactDate.slice(0, 4)) - years;
  return `${year}${compactDate.slice(4)}`;
}

interface FreeSisMetadataPayload {
  dsLatestDate?: Array<{
    TMPV1?: string;
    TMPV2?: string;
  }>;
}

interface FreeSisGridPayload {
  ds1?: Array<Record<string, unknown>>;
}
