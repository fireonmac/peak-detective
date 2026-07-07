import type {
  InsiderSaleBoard,
  InsiderSaleBoardExcludedReasonCount,
  InsiderSaleBoardRow,
  InsiderSaleBoardService,
  InsiderSaleBoardSummary,
} from "./sale-board-service.ts";
import type { SecForm4ExcludedReason } from "./sec-form-4-ownership-xml.ts";

export interface DartElestockIssuer {
  corpCode: string;
  stockCode: string;
  displayName: string;
}

export interface OpenDartElestockBoardServiceOptions {
  apiKey: string | undefined;
  fetch?: typeof fetch;
  issuers: readonly DartElestockIssuer[];
  maxRows?: number;
  now?: () => Date;
}

interface OpenDartElestockResponse {
  status?: unknown;
  message?: unknown;
  list?: unknown;
}

interface OpenDartElestockItem {
  rcept_no?: unknown;
  rcept_dt?: unknown;
  corp_code?: unknown;
  corp_name?: unknown;
  repror?: unknown;
  isu_exctv_rgist_at?: unknown;
  isu_exctv_ofcps?: unknown;
  isu_main_shrholdr?: unknown;
  sp_stock_lmp_cnt?: unknown;
  sp_stock_lmp_irds_cnt?: unknown;
  sp_stock_lmp_rate?: unknown;
  sp_stock_lmp_irds_rate?: unknown;
}

export function createOpenDartElestockBoardService(
  options: OpenDartElestockBoardServiceOptions,
): InsiderSaleBoardService {
  return {
    async getInsiderSaleBoard() {
      const observedAt = options.now?.() ?? new Date();
      const maxRows = options.maxRows ?? 50;

      if (options.apiKey === undefined || options.apiKey.trim().length === 0) {
        return failedBoard({
          observedAt,
          statusLabel: "OpenDART 키 없음",
          failureMessage: "OPENDART_API_KEY가 설정되지 않았습니다.",
        });
      }

      try {
        const fetcher = options.fetch ?? fetch;
        const issuerByCorpCode = new Map(options.issuers.map((issuer) => [issuer.corpCode, issuer]));
        const issuerResults = await Promise.all(
          options.issuers.map((issuer) => fetchElestockIssuer(fetcher, options.apiKey!, issuer)),
        );
        const items = issuerResults.flat();
        const rows = items
          .map((item, index) => toBoardRow(item, index, issuerByCorpCode))
          .filter((row): row is InsiderSaleBoardRow => row !== null)
          .sort(
            (left, right) =>
              right.receivedAt.getTime() - left.receivedAt.getTime() ||
              right.transactionDate.getTime() - left.transactionDate.getTime(),
          )
          .slice(0, maxRows);
        const excludedReasons = rows
          .map((row) => row.excludedReason)
          .filter((reason): reason is SecForm4ExcludedReason => reason !== null);

        return {
          id: "dart-elestock-board",
          status: rows.length > 0 ? "fresh" : "missing",
          statusLabel: rows.length > 0 ? "OpenDART 연결됨" : "새 보고 없음",
          observedAt,
          sourceLabel: "OpenDART 임원·주요주주 소유보고 · 보유 증감 기준 · 투자 판단 아님",
          failureMessage: null,
          summary: {
            filingsScanned: options.issuers.length,
            transactionsScanned: items.length,
            displayedTransactions: rows.length,
            excludedTransactions: excludedReasons.length,
            excludedReasons: countExcludedReasons(excludedReasons),
          },
          rows,
        };
      } catch (error) {
        return failedBoard({
          observedAt,
          statusLabel: "OpenDART 확인 실패",
          failureMessage: error instanceof Error ? error.message : "Unknown OpenDART error",
        });
      }
    },
  };
}

async function fetchElestockIssuer(
  fetcher: typeof fetch,
  apiKey: string,
  issuer: DartElestockIssuer,
): Promise<OpenDartElestockItem[]> {
  const params = new URLSearchParams({
    crtfc_key: apiKey,
    corp_code: issuer.corpCode,
  });
  const response = await fetcher(`https://opendart.fss.or.kr/api/elestock.json?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`OpenDART request failed: ${response.status}`);
  }

  const payload = (await response.json()) as OpenDartElestockResponse;
  const status = readText(payload.status);

  if (status === "013") {
    return [];
  }

  if (status !== "000") {
    throw new Error(`OpenDART ${status ?? "unknown"}: ${readText(payload.message) ?? "unknown error"}`);
  }

  return Array.isArray(payload.list) ? payload.list.filter(isRecord) : [];
}

function toBoardRow(
  item: OpenDartElestockItem,
  index: number,
  issuerByCorpCode: ReadonlyMap<string, DartElestockIssuer>,
): InsiderSaleBoardRow | null {
  const corpCode = readText(item.corp_code);
  const receiptNumber = readText(item.rcept_no);
  const receiptDate = parseDartDate(readText(item.rcept_dt));
  const issuer = corpCode === null ? undefined : issuerByCorpCode.get(corpCode);
  const changeCount = parseDartNumber(readText(item.sp_stock_lmp_irds_cnt));

  if (corpCode === null || receiptNumber === null || receiptDate === null || issuer === undefined) {
    return null;
  }

  const direction = changeCount < 0 ? "sale" : changeCount > 0 ? "purchase" : "neutral";
  const transactionCode =
    changeCount < 0 ? "DART_DECREASE" : changeCount > 0 ? "DART_INCREASE" : "DART_UNCHANGED";
  const absoluteChange = Math.abs(changeCount);

  return {
    id: `${receiptNumber}:${index}`,
    direction,
    issuerSymbol: issuer.stockCode,
    issuerName: readText(item.corp_name) ?? issuer.displayName,
    ownerName: readText(item.repror),
    ownerRole: dartOwnerRole(item),
    transactionCategory:
      changeCount < 0 ? "eligible_sale" : changeCount > 0 ? "purchase_evidence" : "excluded",
    excludedReason: changeCount === 0 ? "unsupported_code" : null,
    transactionCode,
    securityTitle: "특정증권등",
    transactionDate: receiptDate,
    filedAt: receiptDate,
    receivedAt: receiptDate,
    shares: Number.isFinite(absoluteChange) ? String(absoluteChange) : null,
    pricePerShare: null,
    amount: null,
    plannedStatus: "unknown",
    sourceUrl: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${receiptNumber}`,
    accessionNumber: receiptNumber,
  };
}

function dartOwnerRole(item: OpenDartElestockItem): string | null {
  return [
    readText(item.isu_exctv_rgist_at),
    readText(item.isu_exctv_ofcps),
    readText(item.isu_main_shrholdr),
  ]
    .filter((part): part is string => part !== null && part.trim().length > 0 && part !== "-")
    .join(" · ") || null;
}

function failedBoard(input: {
  failureMessage: string;
  observedAt: Date;
  statusLabel: string;
}): InsiderSaleBoard {
  return {
    id: "dart-elestock-board",
    status: "failed",
    statusLabel: input.statusLabel,
    observedAt: input.observedAt,
    sourceLabel: "OpenDART 임원·주요주주 소유보고 · 확인 실패 · 투자 판단 아님",
    failureMessage: input.failureMessage,
    summary: emptySummary(),
    rows: [],
  };
}

function emptySummary(): InsiderSaleBoardSummary {
  return {
    filingsScanned: 0,
    transactionsScanned: 0,
    displayedTransactions: 0,
    excludedTransactions: 0,
    excludedReasons: [],
  };
}

function countExcludedReasons(
  reasons: readonly SecForm4ExcludedReason[],
): InsiderSaleBoardExcludedReasonCount[] {
  const reasonCounts = new Map<SecForm4ExcludedReason, number>();
  for (const reason of reasons) {
    reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
  }

  return Array.from(reasonCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason));
}

function isRecord(value: unknown): value is OpenDartElestockItem {
  return value !== null && typeof value === "object";
}

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseDartDate(value: string | null): Date | null {
  if (value === null) {
    return null;
  }

  const normalized = /^\d{8}$/.test(value)
    ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
    : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return null;
  }

  const date = new Date(`${normalized}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDartNumber(value: string | null): number {
  if (value === null) {
    return 0;
  }

  const parsed = Number(value.replaceAll(",", ""));
  return Number.isFinite(parsed) ? parsed : 0;
}
