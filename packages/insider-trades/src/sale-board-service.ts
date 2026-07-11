import type {
  InsiderTradeFilingProvider,
  InsiderTradeOwnershipXmlFiling,
} from "./filing-provider.ts";
import {
  parseSecForm4OwnershipXml,
  secForm4ExcludedReasonSchema,
  secForm4PlannedStatusSchema,
  secForm4TransactionCategorySchema,
  type SecForm4ExcludedReason,
  type SecForm4NonDerivativeTransaction,
  type SecForm4OwnershipDocument,
  type SecForm4TransactionCategory,
} from "./sec-form-4-ownership-xml.ts";
import { z } from "zod";

export const insiderSaleBoardStatusSchema = z.enum(["fresh", "missing", "failed"]);
export type InsiderSaleBoardStatus = z.infer<typeof insiderSaleBoardStatusSchema>;

export const insiderSaleBoardExcludedReasonCountSchema = z.object({
  reason: secForm4ExcludedReasonSchema,
  count: z.number().int().nonnegative(),
});
export type InsiderSaleBoardExcludedReasonCount = z.infer<typeof insiderSaleBoardExcludedReasonCountSchema>;

export const insiderSaleBoardSummarySchema = z.object({
  filingsScanned: z.number().int().nonnegative(),
  transactionsScanned: z.number().int().nonnegative(),
  displayedTransactions: z.number().int().nonnegative(),
  excludedTransactions: z.number().int().nonnegative(),
  excludedReasons: z.array(insiderSaleBoardExcludedReasonCountSchema),
});
export type InsiderSaleBoardSummary = z.infer<typeof insiderSaleBoardSummarySchema>;

export const insiderSaleBoardRowSchema = z.object({
  id: z.string(),
  direction: z.enum(["neutral", "purchase", "sale"]),
  issuerSymbol: z.string(),
  issuerName: z.string(),
  ownerName: z.string().nullable(),
  ownerRole: z.string().nullable(),
  transactionCategory: secForm4TransactionCategorySchema,
  excludedReason: secForm4ExcludedReasonSchema.nullable(),
  transactionCode: z.string(),
  securityTitle: z.string(),
  transactionDate: z.date(),
  filedAt: z.date(),
  receivedAt: z.date(),
  shares: z.string().nullable(),
  pricePerShare: z.string().nullable(),
  amount: z.string().nullable(),
  plannedStatus: secForm4PlannedStatusSchema,
  sourceUrl: z.string(),
  accessionNumber: z.string(),
});
export type InsiderSaleBoardRow = z.infer<typeof insiderSaleBoardRowSchema>;

export const insiderSaleBoardSchema = z.object({
  id: z.string(),
  status: insiderSaleBoardStatusSchema,
  statusLabel: z.string(),
  observedAt: z.date(),
  observedFrom: z.date().optional(),
  windowDays: z.number().int().positive().optional(),
  sourceLabel: z.string(),
  failureMessage: z.string().nullable(),
  summary: insiderSaleBoardSummarySchema,
  rows: z.array(insiderSaleBoardRowSchema),
});
export type InsiderSaleBoard = z.infer<typeof insiderSaleBoardSchema>;

export interface InsiderSaleBoardServiceOptions {
  now?: () => Date;
  maxRows?: number;
}

export interface InsiderSaleBoardService {
  getInsiderSaleBoard(): Promise<InsiderSaleBoard>;
}

export function createInsiderSaleBoardService(
  filingProvider: InsiderTradeFilingProvider,
  options: InsiderSaleBoardServiceOptions = {},
): InsiderSaleBoardService {
  return {
    async getInsiderSaleBoard() {
      const now = options.now ?? (() => new Date());
      const maxRows = options.maxRows ?? 50;
      const observedAt = now();

      try {
        const filings = await filingProvider.listOwnershipXmlFilings();
        const analyses = filings.map(analyzeFiling);
        const rows = analyses
          .flatMap((analysis) => analysis.rows)
          .sort(
            (left, right) =>
              right.receivedAt.getTime() - left.receivedAt.getTime() ||
              right.transactionDate.getTime() - left.transactionDate.getTime(),
          )
          .slice(0, maxRows);
        const summary = summaryForAnalyses(analyses, rows.length);

        return insiderSaleBoardSchema.parse({
          id: "insider-sale-board",
          status: rows.length > 0 ? "fresh" : "missing",
          statusLabel: rows.length > 0 ? "SEC 연결됨" : "새 거래 없음",
          observedAt,
          sourceLabel: "SEC Form 4 · 내부자 매수·매도 표시 · 투자 판단 아님",
          failureMessage: null,
          summary,
          rows,
        });
      } catch (error) {
        return insiderSaleBoardSchema.parse({
          id: "insider-sale-board",
          status: "failed",
          statusLabel: "SEC 확인 실패",
          observedAt,
          sourceLabel: "SEC Form 4 · 확인 실패 · 투자 판단 아님",
          failureMessage: error instanceof Error ? error.message : "Unknown SEC EDGAR error",
          summary: emptySummary(),
          rows: [],
        });
      }
    },
  };
}

interface FilingAnalysis {
  rows: InsiderSaleBoardRow[];
  transactionsScanned: number;
  excludedReasons: SecForm4ExcludedReason[];
}

function analyzeFiling(filing: InsiderTradeOwnershipXmlFiling): FilingAnalysis {
  const parseResult = parseSecForm4OwnershipXml(filing.ownershipXml, {
    accessionNumber: filing.accessionNumber,
    sourceUrl: filing.sourceUrl,
    receivedAt: filing.receivedAt,
  });

  if (!parseResult.ok) {
    return {
      rows: [],
      transactionsScanned: 0,
      excludedReasons: [],
    };
  }

  return {
    rows: parseResult.document.nonDerivativeTransactions.map((transaction) =>
      toBoardRow(filing, parseResult.document, transaction),
    ),
    transactionsScanned: parseResult.document.nonDerivativeTransactions.length,
    excludedReasons: parseResult.document.nonDerivativeTransactions
      .map((transaction) => transaction.excludedReason)
      .filter((reason): reason is SecForm4ExcludedReason => reason !== null),
  };
}

function summaryForAnalyses(
  analyses: FilingAnalysis[],
  displayedTransactions: number,
): InsiderSaleBoardSummary {
  const reasonCounts = new Map<SecForm4ExcludedReason, number>();
  let transactionsScanned = 0;

  for (const analysis of analyses) {
    transactionsScanned += analysis.transactionsScanned;
    for (const reason of analysis.excludedReasons) {
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
    }
  }

  return {
    filingsScanned: analyses.length,
    transactionsScanned,
    displayedTransactions,
    excludedTransactions: Array.from(reasonCounts.values()).reduce(
      (total, count) => total + count,
      0,
    ),
    excludedReasons: Array.from(reasonCounts.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason)),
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

function toBoardRow(
  filing: InsiderTradeOwnershipXmlFiling,
  document: SecForm4OwnershipDocument,
  transaction: SecForm4NonDerivativeTransaction,
): InsiderSaleBoardRow {
  const owner =
    document.reportingOwners.find((candidate) => candidate.cik === transaction.reportingOwnerCik) ??
    document.reportingOwners[0] ??
    null;

  return {
    id: `${filing.accessionNumber}:${transaction.transactionId}`,
    direction:
      transaction.category === "purchase_evidence"
        ? "purchase"
        : transaction.acquiredDisposedCode === "A"
          ? "purchase"
          : "sale",
    issuerSymbol: document.issuer.tradingSymbol,
    issuerName: document.issuer.name,
    ownerName: owner?.name ?? null,
    ownerRole: owner === null ? null : roleLabel(owner.relationship),
    transactionCategory: transaction.category,
    excludedReason: transaction.excludedReason,
    transactionCode: transaction.transactionCode,
    securityTitle: transaction.securityTitle,
    transactionDate: transaction.transactionDate,
    filedAt: filing.filedAt,
    receivedAt: filing.receivedAt,
    shares: transaction.shares,
    pricePerShare: transaction.pricePerShare,
    amount: amountFor(transaction),
    plannedStatus: transaction.plannedStatus,
    sourceUrl: filing.sourceUrl,
    accessionNumber: filing.accessionNumber,
  };
}

function roleLabel(
  relationship: SecForm4OwnershipDocument["reportingOwners"][number]["relationship"],
): string | null {
  if (relationship.isOfficer && relationship.officerTitle !== null) {
    return relationship.officerTitle;
  }

  if (relationship.isOfficer) {
    return "Officer";
  }

  if (relationship.isDirector) {
    return "Director";
  }

  if (relationship.isTenPercentOwner) {
    return "10% Owner";
  }

  return relationship.otherText ?? null;
}

function amountFor(
  transaction: Pick<SecForm4NonDerivativeTransaction, "shares" | "pricePerShare">,
): string | null {
  const shares = transaction.shares === null ? null : Number(transaction.shares);
  const price = transaction.pricePerShare === null ? null : Number(transaction.pricePerShare);

  if (shares === null || price === null || !Number.isFinite(shares) || !Number.isFinite(price)) {
    return null;
  }

  return (shares * price).toFixed(2);
}
