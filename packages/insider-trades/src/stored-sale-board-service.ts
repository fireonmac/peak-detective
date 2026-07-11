import type {
  InsiderTransaction,
  InsiderTransactionRepository,
  InsiderTransactionWithFiling,
  SourceFiling,
} from "@peak-detective/core";
import { z } from "zod";
import type { InsiderTradeRadarIssuer } from "./radar-service.ts";
import {
  insiderSaleBoardSchema,
  type InsiderSaleBoard,
  type InsiderSaleBoardRow,
  type InsiderSaleBoardService,
} from "./sale-board-service.ts";
import {
  secForm4ExcludedReasonSchema,
  type SecForm4ExcludedReason,
} from "./sec-form-4-ownership-xml.ts";

export interface StoredInsiderSaleBoardServiceOptions {
  issuers: readonly InsiderTradeRadarIssuer[];
  now?: () => Date;
  maxRows?: number;
  windowDays?: number;
  source?: string;
  boardId?: string;
  statusLabels?: {
    fresh: string;
    missing: string;
    failed: string;
  };
  sourceLabels?: {
    fresh: string;
    failed: string;
  };
}

const sourceFilingIssuerMetadataSchema = z.looseObject({
  issuerName: z.string().optional(),
  issuerTradingSymbol: z.string().optional(),
});

export function createStoredInsiderSaleBoardService(
  repository: InsiderTransactionRepository,
  options: StoredInsiderSaleBoardServiceOptions,
): InsiderSaleBoardService {
  return {
    async getInsiderSaleBoard() {
      const now = options.now ?? (() => new Date());
      const maxRows = options.maxRows ?? 50;
      const windowDays = options.windowDays ?? 90;
      const observedAt = now();
      const observedFrom = subtractDays(observedAt, windowDays);
      const labels = boardLabels(options);

      try {
        const rowsWithFilings = await readRows(repository, options.issuers, observedFrom, observedAt, options.source);
        const rows = rowsWithFilings
          .map((row) => toBoardRow(row, options.issuers))
          .sort(
            (left, right) =>
              right.receivedAt.getTime() - left.receivedAt.getTime() ||
              right.transactionDate.getTime() - left.transactionDate.getTime(),
          )
          .slice(0, maxRows);

        return insiderSaleBoardSchema.parse({
          id: options.boardId ?? "insider-sale-board",
          status: rows.length > 0 ? "fresh" : "missing",
          statusLabel: rows.length > 0 ? labels.status.fresh : labels.status.missing,
          observedAt,
          observedFrom,
          windowDays,
          sourceLabel: labels.source.fresh,
          failureMessage: null,
          summary: summaryFor(rowsWithFilings, rows.length),
          rows,
        });
      } catch (error) {
        return failedBoard(error, observedAt, options);
      }
    },
  };
}

export function createStoredInsiderSaleBoardFailure(
  error: unknown,
  observedAt = new Date(),
  options: StoredInsiderSaleBoardServiceOptions = { issuers: [] },
): InsiderSaleBoard {
  return failedBoard(error, observedAt, options);
}

async function readRows(
  repository: InsiderTransactionRepository,
  issuers: readonly InsiderTradeRadarIssuer[],
  from: Date,
  to: Date,
  source: string | undefined,
): Promise<InsiderTransactionWithFiling[]> {
  const rowsByIssuer = await Promise.all(
    issuers.map((issuer) =>
      repository.findInsiderTransactionsWithFilings({
        issuerCik: issuer.issuerCik,
        from,
        to,
        source,
      }),
    ),
  );

  return rowsByIssuer.flat();
}

function toBoardRow(
  row: InsiderTransactionWithFiling,
  issuers: readonly InsiderTradeRadarIssuer[],
): InsiderSaleBoardRow {
  const issuer = issuers.find((candidate) => candidate.issuerCik === row.filing.issuerCik);
  const metadata = sourceFilingIssuerMetadataSchema.safeParse(row.filing.metadata);
  const issuerSymbol = metadata.success ? metadata.data.issuerTradingSymbol : undefined;
  const issuerName = metadata.success ? metadata.data.issuerName : undefined;
  const excludedReason = secForm4ExcludedReasonSchema.safeParse(row.transaction.excludedReason);
  const metadataOwnerRole = ownerRoleFromMetadata(row.transaction.metadata);

  return {
    id: `${row.filing.accessionNumber}:${row.transaction.transactionId}`,
    direction: directionFor(row.transaction),
    issuerSymbol: issuerSymbol ?? issuer?.symbol ?? row.filing.issuerCik,
    issuerName: issuerName ?? issuer?.displayName ?? row.filing.issuerCik,
    ownerName: row.transaction.reportingOwnerName,
    ownerRole: metadataOwnerRole ?? roleLabel(row.transaction.reportingOwnerRelationship),
    transactionCategory: row.transaction.category,
    excludedReason: excludedReason.success ? excludedReason.data : null,
    transactionCode: row.transaction.transactionCode,
    securityTitle: row.transaction.securityTitle,
    transactionDate: row.transaction.transactionDate,
    filedAt: row.filing.filedAt,
    receivedAt: row.filing.receivedAt,
    shares: row.transaction.shares,
    pricePerShare: row.transaction.pricePerShare,
    amount: amountFor(row.transaction),
    plannedStatus: row.transaction.plannedStatus,
    sourceUrl: row.filing.sourceUrl,
    accessionNumber: row.filing.accessionNumber,
  };
}

function directionFor(transaction: InsiderTransaction): InsiderSaleBoardRow["direction"] {
  if (transaction.category === "purchase_evidence") {
    return "purchase";
  }

  if (transaction.acquiredDisposedCode === null) {
    return "neutral";
  }

  return transaction.acquiredDisposedCode === "A" ? "purchase" : "sale";
}

function ownerRoleFromMetadata(metadata: Record<string, unknown>): string | null {
  const ownerRole = metadata.ownerRole;
  return typeof ownerRole === "string" && ownerRole.trim().length > 0 ? ownerRole : null;
}

function roleLabel(
  relationship: InsiderTransaction["reportingOwnerRelationship"],
): string | null {
  if (relationship === null) {
    return null;
  }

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
  transaction: Pick<InsiderTransaction, "shares" | "pricePerShare">,
): string | null {
  const shares = transaction.shares === null ? null : Number(transaction.shares);
  const price = transaction.pricePerShare === null ? null : Number(transaction.pricePerShare);

  if (shares === null || price === null || !Number.isFinite(shares) || !Number.isFinite(price)) {
    return null;
  }

  return (shares * price).toFixed(2);
}

function summaryFor(
  rows: readonly InsiderTransactionWithFiling[],
  displayedTransactions: number,
): InsiderSaleBoard["summary"] {
  const filingIds = new Set<string>();
  const reasonCounts = new Map<SecForm4ExcludedReason, number>();

  for (const row of rows) {
    filingIds.add(row.filing.id);
    const excludedReason = secForm4ExcludedReasonSchema.safeParse(row.transaction.excludedReason);
    if (excludedReason.success) {
      reasonCounts.set(excludedReason.data, (reasonCounts.get(excludedReason.data) ?? 0) + 1);
    }
  }

  const excludedReasons = Array.from(reasonCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason));

  return {
    filingsScanned: filingIds.size,
    transactionsScanned: rows.length,
    displayedTransactions,
    excludedTransactions: excludedReasons.reduce((total, reason) => total + reason.count, 0),
    excludedReasons,
  };
}

function failedBoard(
  error: unknown,
  observedAt: Date,
  options: StoredInsiderSaleBoardServiceOptions = { issuers: [] },
): InsiderSaleBoard {
  const labels = boardLabels(options);
  const windowDays = options.windowDays ?? 90;

  return insiderSaleBoardSchema.parse({
    id: options.boardId ?? "insider-sale-board",
    status: "failed",
    statusLabel: labels.status.failed,
    observedAt,
    observedFrom: subtractDays(observedAt, windowDays),
    windowDays,
    sourceLabel: labels.source.failed,
    failureMessage: error instanceof Error ? error.message : "Unknown insider transaction DB error",
    summary: emptySummary(),
    rows: [],
  });
}

function boardLabels(options: StoredInsiderSaleBoardServiceOptions) {
  return {
    status: options.statusLabels ?? {
      fresh: "저장 DB 조회됨",
      missing: "저장 거래 없음",
      failed: "저장 DB 조회 실패",
    },
    source: options.sourceLabels ?? {
      fresh: "SEC Form 4 · 저장 DB 조회 · 투자 판단 아님",
      failed: "SEC Form 4 · DB 조회 실패 · 투자 판단 아님",
    },
  };
}

function emptySummary(): InsiderSaleBoard["summary"] {
  return {
    filingsScanned: 0,
    transactionsScanned: 0,
    displayedTransactions: 0,
    excludedTransactions: 0,
    excludedReasons: [],
  };
}

function subtractDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() - days);
  return result;
}
