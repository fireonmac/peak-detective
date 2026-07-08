import type {
  InsiderTransaction,
  InsiderTransactionRepository,
} from "@peak-detective/core";
import {
  insiderTransactionCategorySchema,
  insiderTransactionPlannedStatusSchema,
} from "@peak-detective/core";
import { z } from "zod";

export const insiderTradeRadarIssuerSchema = z.object({
  issuerCik: z.string(),
  symbol: z.string(),
  displayName: z.string(),
});
export type InsiderTradeRadarIssuer = z.infer<typeof insiderTradeRadarIssuerSchema>;

export const insiderTradeRadarStatusSchema = z.enum(["active", "watch", "quiet", "missing", "failed"]);
export type InsiderTradeRadarStatus = z.infer<typeof insiderTradeRadarStatusSchema>;

export const insiderTradeRadarTransactionSchema = z.object({
  id: z.string(),
  transactionDate: z.date(),
  ownerName: z.string().nullable(),
  transactionCode: z.string(),
  category: insiderTransactionCategorySchema,
  shares: z.string().nullable(),
  pricePerShare: z.string().nullable(),
  amount: z.string().nullable(),
  plannedStatus: insiderTransactionPlannedStatusSchema,
});
export type InsiderTradeRadarTransaction = z.infer<typeof insiderTradeRadarTransactionSchema>;

export const insiderTradeRadarCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  issuer: insiderTradeRadarIssuerSchema,
  status: insiderTradeRadarStatusSchema,
  statusLabel: z.string(),
  windowDays: z.number().int().positive(),
  observedFrom: z.date(),
  observedTo: z.date(),
  latestTransactionDate: z.date().nullable(),
  eligibleSaleCount: z.number().int().nonnegative(),
  eligibleSaleAmount: z.string().nullable(),
  plannedSaleCount: z.number().int().nonnegative(),
  purchaseEvidenceCount: z.number().int().nonnegative(),
  excludedTransactionCount: z.number().int().nonnegative(),
  totalTransactionCount: z.number().int().nonnegative(),
  summary: z.string(),
  counterEvidence: z.string(),
  sourceLabel: z.string(),
  transactions: z.array(insiderTradeRadarTransactionSchema),
});
export type InsiderTradeRadarCard = z.infer<typeof insiderTradeRadarCardSchema>;

export interface InsiderTradeRadarService {
  getInsiderTradeRadar(): Promise<InsiderTradeRadarCard>;
}

export interface InsiderTradeRadarServiceOptions {
  issuer?: InsiderTradeRadarIssuer;
  windowDays?: number;
  now?: () => Date;
}

export const defaultInsiderTradeRadarIssuer: InsiderTradeRadarIssuer = {
  issuerCik: "0001045810",
  symbol: "NVDA",
  displayName: "NVIDIA",
};

export function createInsiderTradeRadarService(
  repository: InsiderTransactionRepository,
  options: InsiderTradeRadarServiceOptions = {},
): InsiderTradeRadarService {
  return {
    async getInsiderTradeRadar() {
      const issuer = options.issuer ?? defaultInsiderTradeRadarIssuer;
      const windowDays = options.windowDays ?? 30;
      const observedTo = options.now?.() ?? new Date();
      const observedFrom = subtractDays(observedTo, windowDays);
      const transactions = await repository.findInsiderTransactions({
        issuerCik: issuer.issuerCik,
        from: observedFrom,
        to: observedTo,
      });

      return toRadarCard({
        issuer,
        observedFrom,
        observedTo,
        transactions,
        windowDays,
      });
    },
  };
}

export function createMissingInsiderTradeRadarCard(
  message = "내부자 거래 데이터를 불러오지 못했습니다.",
  options: InsiderTradeRadarServiceOptions = {},
): InsiderTradeRadarCard {
  const issuer = options.issuer ?? defaultInsiderTradeRadarIssuer;
  const windowDays = options.windowDays ?? 30;
  const observedTo = options.now?.() ?? new Date();
  const observedFrom = subtractDays(observedTo, windowDays);

  return insiderTradeRadarCardSchema.parse({
    id: "insider-trade-radar",
    title: "내부자는 탈출 중인가?",
    issuer,
    status: "failed",
    statusLabel: "확인 실패",
    windowDays,
    observedFrom,
    observedTo,
    latestTransactionDate: null,
    eligibleSaleCount: 0,
    eligibleSaleAmount: null,
    plannedSaleCount: 0,
    purchaseEvidenceCount: 0,
    excludedTransactionCount: 0,
    totalTransactionCount: 0,
    summary: message,
    counterEvidence: "원천 DB 조회가 회복되면 SEC Form 4 기준으로 다시 표시합니다.",
    sourceLabel: "SEC Form 4 · DB 조회 실패 · 투자 판단 아님",
    transactions: [],
  });
}

function toRadarCard(input: {
  issuer: InsiderTradeRadarIssuer;
  observedFrom: Date;
  observedTo: Date;
  transactions: InsiderTransaction[];
  windowDays: number;
}): InsiderTradeRadarCard {
  const eligibleSales = input.transactions.filter((transaction) => transaction.category === "eligible_sale");
  const purchases = input.transactions.filter((transaction) => transaction.category === "purchase_evidence");
  const excluded = input.transactions.filter((transaction) => transaction.category === "excluded");
  const plannedSales = eligibleSales.filter((transaction) => transaction.plannedStatus === "yes");
  const eligibleSaleAmount = sumAmounts(eligibleSales);
  const latestTransactionDate = latestDate(input.transactions);
  const status = statusFor({
    eligibleSaleCount: eligibleSales.length,
    purchaseEvidenceCount: purchases.length,
    totalTransactionCount: input.transactions.length,
  });

  return insiderTradeRadarCardSchema.parse({
    id: "insider-trade-radar",
    title: "내부자는 탈출 중인가?",
    issuer: input.issuer,
    status,
    statusLabel: statusLabel(status),
    windowDays: input.windowDays,
    observedFrom: input.observedFrom,
    observedTo: input.observedTo,
    latestTransactionDate,
    eligibleSaleCount: eligibleSales.length,
    eligibleSaleAmount,
    plannedSaleCount: plannedSales.length,
    purchaseEvidenceCount: purchases.length,
    excludedTransactionCount: excluded.length,
    totalTransactionCount: input.transactions.length,
    summary: summaryFor({
      eligibleSaleCount: eligibleSales.length,
      eligibleSaleAmount,
      issuerSymbol: input.issuer.symbol,
      windowDays: input.windowDays,
    }),
    counterEvidence: counterEvidenceFor({
      plannedSaleCount: plannedSales.length,
      purchaseEvidenceCount: purchases.length,
      excludedTransactionCount: excluded.length,
    }),
    sourceLabel: "SEC Form 4 · 저장 DB 조회 · 투자 판단 아님",
    transactions: eligibleSales.slice(0, 3).map(toRadarTransaction),
  });
}

function toRadarTransaction(transaction: InsiderTransaction): InsiderTradeRadarTransaction {
  return {
    id: transaction.id,
    transactionDate: transaction.transactionDate,
    ownerName: transaction.reportingOwnerName,
    transactionCode: transaction.transactionCode,
    category: transaction.category,
    shares: transaction.shares,
    pricePerShare: transaction.pricePerShare,
    amount: amountFor(transaction),
    plannedStatus: transaction.plannedStatus,
  };
}

function statusFor(input: {
  eligibleSaleCount: number;
  purchaseEvidenceCount: number;
  totalTransactionCount: number;
}): InsiderTradeRadarStatus {
  if (input.eligibleSaleCount > 0) {
    return input.purchaseEvidenceCount > 0 ? "watch" : "active";
  }

  return input.totalTransactionCount > 0 ? "quiet" : "missing";
}

function statusLabel(status: InsiderTradeRadarStatus): string {
  if (status === "active") {
    return "관찰 강화";
  }

  if (status === "watch") {
    return "혼재";
  }

  if (status === "quiet") {
    return "매도 약함";
  }

  if (status === "missing") {
    return "새 신고 없음";
  }

  return "확인 실패";
}

function summaryFor(input: {
  eligibleSaleCount: number;
  eligibleSaleAmount: string | null;
  issuerSymbol: string;
  windowDays: number;
}): string {
  if (input.eligibleSaleCount === 0) {
    return `${input.issuerSymbol} · 최근 ${input.windowDays}일 적격 매도 없음`;
  }

  return `${input.issuerSymbol} · 최근 ${input.windowDays}일 적격 매도 ${input.eligibleSaleCount}건 · ${formatUsd(input.eligibleSaleAmount)}`;
}

function counterEvidenceFor(input: {
  plannedSaleCount: number;
  purchaseEvidenceCount: number;
  excludedTransactionCount: number;
}): string {
  const parts = [
    input.plannedSaleCount > 0 ? `예정 거래 ${input.plannedSaleCount}건` : "예정 거래 확인 없음",
    input.purchaseEvidenceCount > 0 ? `내부자 매수 ${input.purchaseEvidenceCount}건` : "내부자 매수 없음",
    input.excludedTransactionCount > 0 ? `제외 거래 ${input.excludedTransactionCount}건` : "제외 거래 없음",
  ];

  return parts.join(" · ");
}

function sumAmounts(transactions: InsiderTransaction[]): string | null {
  const total = transactions.reduce((sum, transaction) => sum + Number(amountFor(transaction) ?? 0), 0);
  return total > 0 ? total.toFixed(2) : null;
}

function amountFor(transaction: Pick<InsiderTransaction, "shares" | "pricePerShare">): string | null {
  const shares = transaction.shares === null ? null : Number(transaction.shares);
  const price = transaction.pricePerShare === null ? null : Number(transaction.pricePerShare);

  if (shares === null || price === null || !Number.isFinite(shares) || !Number.isFinite(price)) {
    return null;
  }

  return (shares * price).toFixed(2);
}

function latestDate(transactions: InsiderTransaction[]): Date | null {
  return transactions
    .map((transaction) => transaction.transactionDate)
    .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
}

function formatUsd(value: string | null): string {
  if (value === null) {
    return "금액 산출 불가";
  }

  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value))}`;
}

function subtractDays(value: Date, days: number): Date {
  return new Date(value.getTime() - days * 24 * 60 * 60 * 1000);
}
