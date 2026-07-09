import type {
  InsiderSaleBoard,
  InsiderSaleBoardExcludedReasonCount,
  InsiderSaleBoardRow,
  InsiderSaleBoardService,
  InsiderSaleBoardSummary,
} from "./sale-board-service.ts";
import type { SecForm4ExcludedReason } from "./sec-form-4-ownership-xml.ts";
import {
  createOpenDartElestockProviderClient,
  type DartElestockIssuer,
  type OpenDartElestockReport,
} from "./dart-elestock-source.ts";

export interface OpenDartElestockBoardServiceOptions {
  apiKey: string | undefined;
  fetch?: typeof fetch;
  issuers: readonly DartElestockIssuer[];
  maxRows?: number;
  now?: () => Date;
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
        const result = await createOpenDartElestockProviderClient({
          apiKey: options.apiKey,
          fetch: options.fetch,
        }).fetchElestockReports({
          issuers: options.issuers,
          receivedAt: observedAt,
        });

        if (!result.ok) {
          throw new Error(result.message);
        }

        const rows = result.reports
          .map((report, index) => toBoardRow(report, index))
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
            transactionsScanned: result.reports.length,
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

function toBoardRow(
  report: OpenDartElestockReport,
  index: number,
): InsiderSaleBoardRow {
  const direction = report.shareChangeCount < 0 ? "sale" : report.shareChangeCount > 0 ? "purchase" : "neutral";
  const transactionCode =
    report.shareChangeCount < 0 ? "DART_DECREASE" : report.shareChangeCount > 0 ? "DART_INCREASE" : "DART_UNCHANGED";
  const absoluteChange = Math.abs(report.shareChangeCount);

  return {
    id: `${report.receiptNumber}:${index}`,
    direction,
    issuerSymbol: report.issuer.stockCode,
    issuerName: report.issuerName,
    ownerName: report.ownerName,
    ownerRole: report.ownerRole,
    transactionCategory:
      report.shareChangeCount < 0 ? "eligible_sale" : report.shareChangeCount > 0 ? "purchase_evidence" : "excluded",
    excludedReason: report.shareChangeCount === 0 ? "unsupported_code" : null,
    transactionCode,
    securityTitle: "특정증권등",
    transactionDate: report.receiptDate,
    filedAt: report.receiptDate,
    receivedAt: report.receiptDate,
    shares: Number.isFinite(absoluteChange) ? String(absoluteChange) : null,
    pricePerShare: null,
    amount: null,
    plannedStatus: "unknown",
    sourceUrl: report.sourceUrl,
    accessionNumber: report.receiptNumber,
  };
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
