import type {
  InsiderSaleBoard,
  InsiderSaleBoardRow,
  SecForm4ExcludedReason,
} from "@peak-detective/insider-trades";
import { formatKstDate, relativeKstDate } from "../../../lib/format/date.ts";
import {
  koCompactNumberFormatter,
  koIntegerFormatter,
  koShareQuantityFormatter,
} from "../../../lib/format/number.ts";
import { issuerListingMarket, type BoardIssuer } from "./config.ts";

export type BoardRowViewModel = {
  id: string;
  amount: string;
  companyName: string;
  listingMarket: string;
  owner: string;
  reasonLabel: string;
  reasonTone: "excluded" | "purchase" | "sale";
  ticker: string;
  scaleTone: "excluded" | "purchase" | "sale";
  transactionDateLabel: string;
  transactionDateTitle: string;
};

const tickerKoreanNames: Record<string, string> = {
  "000660": "SK하이닉스",
  "005930": "삼성전자",
  AMD: "AMD",
  AMZN: "아마존",
  AVGO: "브로드컴",
  COP: "코노코필립스",
  CVX: "셰브론",
  GOOGL: "알파벳",
  INTC: "인텔",
  META: "메타",
  MSFT: "마이크로소프트",
  MU: "마이크론",
  NVDA: "엔비디아",
  OXY: "옥시덴털",
  VLO: "발레로",
  XOM: "엑슨모빌",
};

export function rowsForBoard(
  board: InsiderSaleBoard,
  activeIssuer: BoardIssuer | null,
): BoardRowViewModel[] {
  const visibleRows =
    activeIssuer === null
      ? board.rows
      : board.rows.filter((row) => row.issuerSymbol === activeIssuer.symbol);

  return visibleRows.map((row) => ({
    id: row.id,
    ticker: row.issuerSymbol,
    companyName: issuerDisplayName(row.issuerSymbol, row.issuerName),
    listingMarket: issuerListingMarket(row.issuerSymbol) ?? activeIssuer?.listingMarket ?? "시장 미상",
    scaleTone: scaleTone(row),
    reasonLabel: reasonLabel(row),
    reasonTone: reasonTone(row),
    owner: ownerLabel(row),
    amount: tradeAmountLabel(row),
    transactionDateLabel: relativeKstDate(row.transactionDate, board.observedAt),
    transactionDateTitle: formatKstDate(row.transactionDate),
  }));
}

export function issuerDisplayName(symbol: string, fallbackName: string): string {
  return tickerKoreanNames[symbol] ?? fallbackName;
}

function tradeAmountLabel(row: InsiderSaleBoardRow): string {
  if (isDartOwnershipRow(row)) {
    return row.shares === null ? "증감 수량 없음" : `${formatShareQuantity(row.shares)}주`;
  }

  if (shouldShowShareQuantity(row)) {
    return row.shares === null ? "수량 없음" : `${formatShareQuantity(row.shares)}주`;
  }

  return formatUsdForKorean(row.amount);
}

function shouldShowShareQuantity(row: InsiderSaleBoardRow): boolean {
  if (row.transactionCategory !== "excluded") {
    return false;
  }

  if (
    row.excludedReason === "award" ||
    row.excludedReason === "gift" ||
    row.excludedReason === "option_exercise"
  ) {
    return true;
  }

  const amount = row.amount === null ? null : Number(row.amount);
  return amount === null || !Number.isFinite(amount) || amount === 0;
}

function isDartOwnershipRow(row: InsiderSaleBoardRow): boolean {
  return row.transactionCode.startsWith("DART_");
}

function scaleTone(row: InsiderSaleBoardRow): BoardRowViewModel["scaleTone"] {
  if (row.direction === "neutral" || row.transactionCategory === "excluded") {
    return "excluded";
  }

  return row.direction === "purchase" ? "purchase" : "sale";
}

function reasonLabel(row: InsiderSaleBoardRow): string {
  if (row.transactionCode === "DART_DECREASE") {
    return "매도";
  }

  if (row.transactionCode === "DART_INCREASE") {
    return "매수";
  }

  if (row.transactionCode === "DART_UNCHANGED") {
    return "변동 없음";
  }

  if (row.transactionCategory === "eligible_sale") {
    return "매도";
  }

  if (row.transactionCategory === "purchase_evidence") {
    return "매수";
  }

  return row.excludedReason === null ? "제외" : excludedReasonLabel(row.excludedReason);
}

function reasonTone(row: InsiderSaleBoardRow): BoardRowViewModel["reasonTone"] {
  if (row.transactionCategory === "eligible_sale") {
    return "sale";
  }

  if (row.transactionCategory === "purchase_evidence") {
    return "purchase";
  }

  return "excluded";
}

function ownerLabel(row: InsiderSaleBoardRow): string {
  const ownerName = row.ownerName ?? "보고자 미상";
  return row.ownerRole === null ? ownerName : `${ownerName} · ${localizedRole(row.ownerRole)}`;
}

function excludedReasonLabel(reason: SecForm4ExcludedReason): string {
  switch (reason) {
    case "award":
      return "보상";
    case "gift":
      return "증여";
    case "missing_price":
      return "가격 누락";
    case "missing_shares":
      return "수량 누락";
    case "not_disposition":
      return "처분 아님";
    case "option_exercise":
      return "옵션 행사";
    case "tax_withholding":
      return "세금";
    case "unsupported_code":
      return "기타 코드";
  }
}

function localizedRole(value: string): string {
  const normalized = value.toLowerCase();

  if (normalized.includes("chief executive officer") || normalized.includes("ceo")) {
    return "CEO";
  }

  if (normalized.includes("chief financial officer") || normalized.includes("cfo")) {
    return "CFO";
  }

  if (
    normalized.includes("chief accounting officer") ||
    normalized.includes("principal accounting officer")
  ) {
    return "회계책임자";
  }

  if (normalized.includes("president")) {
    return "사장";
  }

  if (normalized.includes("director")) {
    return "이사회";
  }

  if (normalized.includes("10% owner")) {
    return "10% 이상 보유자";
  }

  if (normalized.includes("officer")) {
    return "임원";
  }

  return value;
}

function formatUsdForKorean(value: string | null): string {
  if (value === null) {
    return "금액 산출 불가";
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return value;
  }

  if (parsed >= 100_000_000) {
    return `${formatKoreanCompactNumber(parsed / 100_000_000)}억 달러`;
  }

  if (parsed >= 10_000) {
    return `${formatKoreanCompactNumber(parsed / 10_000)}만 달러`;
  }

  return `${koIntegerFormatter.format(parsed)}달러`;
}

function formatShareQuantity(value: string): string {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return value;
  }

  return koShareQuantityFormatter.format(parsed);
}

function formatKoreanCompactNumber(value: number): string {
  return value >= 100
    ? koIntegerFormatter.format(value)
    : koCompactNumberFormatter.format(value);
}
