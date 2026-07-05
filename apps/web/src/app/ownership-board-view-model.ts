import type {
  InsiderSaleBoard,
  InsiderSaleBoardRow,
  SecForm4ExcludedReason,
} from "@peak-detective/insider-trades";
import type { BoardIssuer } from "./ownership-board-config.ts";

export type BoardRowViewModel = {
  id: string;
  amount: string;
  companyName: string;
  logoUrl: string | null;
  owner: string;
  reasonDescription: string;
  reasonLabel: string;
  reasonTone: "excluded" | "purchase" | "sale";
  ticker: string;
  scaleTone: "excluded" | "purchase" | "sale";
  transactionDateLabel: string;
  transactionDateTitle: string;
};

const tickerLogoDomains: Record<string, string> = {
  "000660": "skhynix.com",
  "005930": "samsung.com",
  AMD: "amd.com",
  AMZN: "amazon.com",
  AVGO: "broadcom.com",
  COP: "www.conocophillips.com",
  CVX: "chevron.com",
  GOOGL: "google.com",
  INTC: "intel.com",
  META: "meta.com",
  MSFT: "microsoft.com",
  MU: "micron.com",
  NVDA: "nvidia.com",
  OXY: "oxy.com",
  VLO: "valero.com",
  XOM: "exxonmobil.com",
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

const tickerAvatarPalette: Record<string, { background: string; foreground: string }> = {
  "0006": { background: "#FFF7ED", foreground: "#EA580C" },
  "0059": { background: "#E0F2FE", foreground: "#075985" },
  AMD: { background: "#F2F4F7", foreground: "#111827" },
  AMZN: { background: "#FFF7ED", foreground: "#9A3412" },
  AVGO: { background: "#FCE7F3", foreground: "#9D174D" },
  COP: { background: "#EEF2FF", foreground: "#3730A3" },
  CVX: { background: "#ECFDF5", foreground: "#047857" },
  GOOGL: { background: "#EEF2FF", foreground: "#4338CA" },
  INTC: { background: "#E0F2FE", foreground: "#075985" },
  META: { background: "#DBEAFE", foreground: "#1D4ED8" },
  MSFT: { background: "#F3F4F6", foreground: "#111827" },
  MU: { background: "#EEF2FF", foreground: "#3730A3" },
  NVDA: { background: "#ECFCCB", foreground: "#365314" },
  OXY: { background: "#FFF7ED", foreground: "#9A3412" },
  VLO: { background: "#FEF3C7", foreground: "#92400E" },
  XOM: { background: "#FEE2E2", foreground: "#991B1B" },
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
    scaleTone: scaleTone(row),
    reasonLabel: reasonLabel(row),
    reasonDescription: reasonDescription(row),
    reasonTone: reasonTone(row),
    logoUrl: tickerLogoUrl(row.issuerSymbol),
    owner: ownerLabel(row),
    amount: tradeAmountLabel(row),
    transactionDateLabel: relativeKstDate(row.transactionDate, board.observedAt),
    transactionDateTitle: formatKstDate(row.transactionDate),
  }));
}

export function issuerDisplayName(symbol: string, fallbackName: string): string {
  return tickerKoreanNames[symbol] ?? fallbackName;
}

export function tickerAvatarSrc(ticker: string): string {
  const label = tickerAvatarLabel(ticker);
  const palette = tickerAvatarPalette[label] ?? {
    background: "#F3F4F6",
    foreground: "#374151",
  };
  const fontSize = label.length > 3 ? 8 : label.length > 2 ? 9 : 10;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="${palette.background}"/><text x="16" y="20.5" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${palette.foreground}">${escapeSvg(label)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function tickerLogoUrl(ticker: string): string | null {
  const normalized = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const domain = tickerLogoDomains[normalized] ?? tickerLogoDomains[tickerAvatarLabel(ticker)];
  return domain === undefined
    ? null
    : `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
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

function reasonDescription(row: InsiderSaleBoardRow): string {
  if (row.transactionCode === "DART_DECREASE") {
    return "OpenDART 임원·주요주주 소유보고에서 특정증권등 소유 수가 감소한 보고입니다. 전광판에서는 매도로 통일 표시하지만 실제 장내 매도인지까지는 원문 확인이 필요합니다.";
  }

  if (row.transactionCode === "DART_INCREASE") {
    return "OpenDART 임원·주요주주 소유보고에서 특정증권등 소유 수가 증가한 보고입니다. 전광판에서는 매수로 통일 표시하지만 실제 장내 매수인지까지는 원문 확인이 필요합니다.";
  }

  if (row.transactionCode === "DART_UNCHANGED") {
    return "OpenDART 임원·주요주주 소유보고에서 특정증권등 소유 수 변동이 확인되지 않은 보고입니다.";
  }

  if (row.transactionCategory === "eligible_sale") {
    return "수량과 가격이 확인되는 보통주 매도입니다. 내부자의 실제 매도 신호로 읽을 수 있는 거래입니다.";
  }

  if (row.transactionCategory === "purchase_evidence") {
    return "내부자가 주식을 매수한 거래입니다. 매도 전광판에서도 반대 신호로 함께 표시합니다.";
  }

  if (row.excludedReason === null) {
    return "현재 전광판의 적격 매수·매도 기준에 들어가지 않는 Form 4 거래입니다.";
  }

  return excludedReasonDescription(row.excludedReason);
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

function excludedReasonDescription(reason: SecForm4ExcludedReason): string {
  switch (reason) {
    case "award":
      return "주식 보상이나 부여 성격입니다. 임원이 시장에서 자발적으로 판 거래가 아니므로 매도 신호에서 제외합니다.";
    case "gift":
      return "증여로 보고된 거래입니다. 시장 매수·매도 판단과 다르므로 제외합니다.";
    case "missing_price":
      return "가격 정보가 없어 거래 금액을 안정적으로 계산할 수 없습니다.";
    case "missing_shares":
      return "수량 정보가 없어 거래 규모를 판단하기 어렵습니다.";
    case "not_disposition":
      return "보통주 매도로 보기 어려운 거래라 적격 매도에서 제외합니다.";
    case "option_exercise":
      return "옵션 행사입니다. 주식을 시장에서 매수·매도한 거래와 성격이 달라 제외합니다.";
    case "tax_withholding":
      return "세금 원천징수를 위한 처분입니다. 보상 과정의 자동 매도 성격이라 내부자의 자발적 매도로 보지 않습니다.";
    case "unsupported_code":
      return "현재 전광판에서 해석하지 않는 Form 4 거래 유형입니다.";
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

function tickerAvatarLabel(ticker: string): string {
  const normalized = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return normalized.length === 0 ? "SEC" : normalized.slice(0, 4);
}

function escapeSvg(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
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

  return `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(parsed)}달러`;
}

function formatShareQuantity(value: string): string {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return value;
  }

  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 4,
  }).format(parsed);
}

function formatKoreanCompactNumber(value: number): string {
  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: value >= 100 ? 0 : 1,
  }).format(value);
}

function relativeKstDate(value: Date, base: Date): string {
  const days = daysBetweenKstDates(value, base);

  if (days <= 0) {
    return "오늘";
  }

  if (days >= 365) {
    return `${Math.floor(days / 365)}년 전`;
  }

  return `${new Intl.NumberFormat("ko-KR").format(days)}일 전`;
}

function daysBetweenKstDates(value: Date, base: Date): number {
  const start = kstDayNumber(value);
  const end = kstDayNumber(base);
  return Math.max(0, end - start);
}

function kstDayNumber(value: Date): number {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Seoul",
    year: "numeric",
  });
  const parts = formatter.formatToParts(value);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

function formatKstDate(value: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    day: "2-digit",
    month: "long",
    timeZone: "Asia/Seoul",
    year: "numeric",
  }).format(value);
}
