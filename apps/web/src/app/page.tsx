import { Suspense } from "react";
import {
  FixtureInsiderTradeFilingProvider,
  SecEdgarFilingProvider,
  createOpenDartElestockBoardService,
  createInsiderSaleBoardService,
  type DartElestockIssuer,
  type InsiderSaleBoard,
  type InsiderSaleBoardRow,
  type InsiderTradeRadarIssuer,
  type SecForm4ExcludedReason,
} from "@peak-detective/insider-trades";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip.tsx";

export const dynamic = "force-dynamic";

const boardColumns = ["종목", "관계자", "규모", "사유", "거래일"];
const boardGridColumns =
  "grid-cols-[minmax(150px,1.15fr)_minmax(260px,2fr)_minmax(120px,0.85fr)_minmax(110px,0.65fr)_minmax(86px,0.45fr)]";
const insiderBoardCacheTtlMs = 15 * 60 * 1000;
const skeletonRows = Array.from({ length: 6 }, (_, index) => `insider-board-loading-row-${index + 1}`);

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type HomeProps = {
  searchParams?: SearchParams;
};

const insiderBoardCache = new Map<
  string,
  {
    expiresAt: number;
    value: InsiderSaleBoard;
  }
>();

export default async function Home({ searchParams }: HomeProps = {}) {
  const selection = await selectedBoard(searchParams);
  const { activeIssuer, activeTheme, boardTheme } = selection;
  const boardPromise = getInsiderSaleBoard(boardTheme);

  return (
    <main aria-label="내부자 매수·매도 전광판" className="flex min-h-screen flex-col bg-background text-foreground">
      <ProductHeader />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <h1 id="insider-board-title" className="sr-only">
          내부자 매수·매도 전광판
        </h1>

        <div className="space-y-3">
          <AdSensePlaceholder />
          <p className="px-1 text-sm font-semibold text-foreground">내부자 매수·매도</p>

          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="space-y-2.5 border-b border-border bg-muted/30 px-4 py-3 sm:px-5">
              <Tabs value={activeTheme.id} className="overflow-visible">
                <TabsList
                  aria-label="감시 테마"
                  className="h-9 w-fit justify-start gap-5 overflow-visible bg-transparent p-0"
                  variant="line"
                >
                  {themeTabs.map((theme) => (
                    <TabsTrigger
                      key={theme.id}
                      asChild
                      className="h-9 !flex-none shrink-0 rounded-none px-0 text-sm font-semibold text-muted-foreground after:!bottom-0 after:!h-0.5 after:bg-foreground data-[state=active]:text-foreground data-[state=active]:after:opacity-100"
                      value={theme.id}
                    >
                      <a href={themeHref(theme)}>{theme.label}</a>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <ul
                  className="flex min-w-0 flex-wrap gap-1.5 py-0.5"
                  aria-label={`${activeTheme.label} 감시 대상 기업`}
                >
                  {activeTheme.issuers.map((issuer) => {
                    const isActive = activeIssuer?.symbol === issuer.symbol;

                    return (
                      <li key={issuer.symbol}>
                        <a
                          aria-current={isActive ? "page" : undefined}
                          className={[
                            "inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium leading-none transition-colors",
                            isActive
                              ? "border-foreground bg-background text-foreground"
                              : "border-transparent bg-transparent text-muted-foreground hover:bg-background hover:text-foreground",
                          ].join(" ")}
                          href={issuerHref(activeTheme, issuer)}
                        >
                          <span className="grid h-4 w-4 shrink-0 place-items-center overflow-hidden rounded-full bg-background">
                            {/* eslint-disable-next-line @next/next/no-img-element -- Small external logo/avatar image inside a compact issuer chip. */}
                            <img
                              alt=""
                              aria-hidden="true"
                              className="h-full w-full rounded-full object-contain"
                              height="16"
                              src={tickerLogoUrl(issuer.symbol) ?? tickerAvatarSrc(issuer.symbol)}
                              width="16"
                            />
                          </span>
                          <span className="whitespace-nowrap">{issuerDisplayName(issuer.symbol, issuer.displayName)}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            <Suspense fallback={<BoardTableSkeleton />}>
              <BoardTable activeIssuer={activeIssuer} boardPromise={boardPromise} />
            </Suspense>
          </section>
        </div>
      </div>

      <ProductFooter />
    </main>
  );
}

function AdSensePlaceholder() {
  return (
    <div
      aria-label="광고 영역"
      className="rounded-lg border border-border bg-muted/30 px-4 py-4 sm:px-5"
    >
      <div className="flex min-h-[90px] items-center justify-center rounded-md border border-dashed border-muted-foreground/40 bg-background px-4 text-xs font-semibold text-muted-foreground">
        AdSense 광고 영역 -- 728 x 90
      </div>
    </div>
  );
}

function ProductHeader() {
  return (
    <header className="border-b border-border bg-background text-foreground">
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto flex min-h-8 w-full max-w-6xl items-center overflow-hidden px-4 text-[11px] font-medium sm:px-6 lg:px-8">
          <span className="shrink-0 text-muted-foreground">환율</span>
          <span className="ml-1.5 shrink-0 tabular-nums text-foreground">USD/KRW --</span>
          <span className="ml-1 shrink-0 tabular-nums text-muted-foreground">0.00%</span>
        </div>
      </div>

      <div className="mx-auto flex min-h-12 w-full max-w-6xl items-center gap-7 px-4 sm:px-6 lg:px-8">
        <p className="shrink-0 text-xl font-black leading-none tracking-tight text-foreground">고점탐정</p>
        <nav aria-label="사이트 내비게이션" className="flex min-w-0 items-center gap-5 text-sm font-semibold">
          <span className="relative flex h-12 items-center text-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-foreground">
            내부자 매수·매도
          </span>
        </nav>
      </div>
    </header>
  );
}

function ProductFooter() {
  return (
    <footer aria-label="사이트 푸터" className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto flex min-h-12 w-full max-w-6xl items-center justify-between gap-4 px-4 text-[11px] font-medium sm:px-6 lg:px-8">
        <span className="shrink-0 text-foreground">고점탐정</span>
        <div className="flex min-w-0 items-center gap-4 overflow-hidden">
          <span className="shrink-0">서비스 정보 --</span>
          <span className="shrink-0">문의 --</span>
        </div>
      </div>
    </footer>
  );
}

async function BoardTable({
  activeIssuer,
  boardPromise,
}: {
  activeIssuer: BoardIssuer | null;
  boardPromise: Promise<InsiderSaleBoard>;
}) {
  const board = await boardPromise;
  const rows = rowsForBoard(board, activeIssuer);

  return (
    <>
      <TooltipProvider>
        <div className="max-h-[min(560px,calc(100vh-260px))] overflow-auto">
          <div className="min-w-[920px]">
            <BoardHeader />

            {rows.length === 0 ? (
              <BoardEmptyState board={board} />
            ) : (
              <div className="divide-y divide-border bg-background">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className={`grid min-h-14 ${boardGridColumns} items-center gap-3 px-4 py-2 text-sm sm:px-5`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 font-medium text-foreground">
                      <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-background">
                        {/* eslint-disable-next-line @next/next/no-img-element -- Small external logo/avatar image inside a dense table. */}
                        <img
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full rounded-full object-contain"
                          height="32"
                          src={row.logoUrl ?? tickerAvatarSrc(row.ticker)}
                          width="32"
                        />
                      </span>
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate">{row.companyName}</span>
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          {row.ticker}
                        </span>
                      </span>
                    </span>
                    <span className="min-w-0 truncate text-muted-foreground">{row.owner}</span>
                    <span
                      className={[
                        "min-w-0 truncate tabular-nums",
                        row.scaleTone === "purchase"
                          ? "text-emerald-700"
                          : row.scaleTone === "sale"
                            ? "text-red-700"
                            : "text-muted-foreground",
                      ].join(" ")}
                    >
                      {row.amount}
                    </span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          aria-label={`${row.reasonLabel}: ${row.reasonDescription}`}
                          className={[
                            "inline-flex min-w-0 w-fit max-w-full items-center rounded-full border px-2.5 py-1 text-xs font-semibold",
                            row.reasonTone === "purchase"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : row.reasonTone === "sale"
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-border bg-muted text-muted-foreground",
                          ].join(" ")}
                          tabIndex={0}
                        >
                          <span className="truncate">{row.reasonLabel}</span>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent align="start" side="top">
                        {row.reasonDescription}
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          aria-label={`거래일 ${row.transactionDateTitle}`}
                          className="inline-flex w-fit justify-self-start tabular-nums text-muted-foreground"
                          tabIndex={0}
                        >
                          {row.transactionDateLabel}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent align="center" side="top">
                        {row.transactionDateTitle}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </TooltipProvider>

    </>
  );
}

function BoardEmptyState({ board }: { board: InsiderSaleBoard }) {
  const isFailed = board.status === "failed";

  return (
    <div className="bg-background px-4 py-8 sm:px-5">
      <div className="mx-auto flex max-w-md flex-col items-center gap-2 text-center">
        <p className={isFailed ? "text-sm font-semibold text-foreground" : "text-sm font-medium text-muted-foreground"}>
          {isFailed ? "SEC 조회 실패" : "표시할 거래 없음"}
        </p>
      </div>
    </div>
  );
}

function BoardTableSkeleton() {
  return (
    <div className="max-h-[min(560px,calc(100vh-260px))] overflow-auto">
      <div className="min-w-[920px]">
        <BoardHeader />

        <div className="divide-y divide-border bg-background">
          {skeletonRows.map((row) => (
            <div
              key={row}
              className={`grid min-h-14 ${boardGridColumns} items-center gap-3 px-4 py-2 sm:px-5`}
            >
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-24 rounded-sm" />
                  <Skeleton className="h-2.5 w-10 rounded-sm" />
                </div>
              </div>
              <Skeleton className="h-3 w-20 rounded-sm" />
              <Skeleton className="h-3 w-16 rounded-sm" />
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-3 w-16 rounded-sm" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BoardHeader() {
  return (
    <div className={`sticky top-0 z-10 grid h-10 ${boardGridColumns} items-center gap-3 border-b border-border bg-muted/95 px-4 text-xs font-semibold text-muted-foreground backdrop-blur sm:px-5`}>
      {boardColumns.map((column) => (
        <span key={column}>{column}</span>
      ))}
    </div>
  );
}

async function getInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  if (process.env.NODE_ENV === "test") {
    if (theme.source === "dart") {
      return createOpenDartElestockBoardService({
        apiKey: "test",
        fetch: openDartFixtureFetch,
        issuers: theme.issuers.map(toDartIssuer),
        now: () => new Date("2026-07-05T00:00:00.000Z"),
      }).getInsiderSaleBoard();
    }

    return createInsiderSaleBoardService(new FixtureInsiderTradeFilingProvider()).getInsiderSaleBoard();
  }

  const now = Date.now();
  const cacheKey = boardCacheKey(theme);
  const cached = insiderBoardCache.get(cacheKey);
  if (cached !== undefined && cached.expiresAt > now) {
    return cached.value;
  }

  const service =
    theme.source === "dart"
      ? createOpenDartElestockBoardService({
          apiKey: process.env.OPENDART_API_KEY,
          issuers: theme.issuers.map(toDartIssuer),
          maxRows: 50,
        })
      : createInsiderSaleBoardService(
          new SecEdgarFilingProvider({
            issuers: theme.issuers,
            maxFilingsPerIssuer: 8,
            userAgent: process.env.SEC_USER_AGENT,
          }),
        );
  const value = await service.getInsiderSaleBoard();
  insiderBoardCache.set(cacheKey, {
    expiresAt: now + insiderBoardCacheTtlMs,
    value,
  });
  return value;
}

type ThemeId = "k-semiconductors" | "semiconductors" | "ai-platforms" | "energy";

type BoardSource = "dart" | "sec";

type BoardIssuer = InsiderTradeRadarIssuer & {
  dartCorpCode?: string;
  market: "KR" | "US";
};

type ThemeTab = {
  id: ThemeId;
  label: string;
  source: BoardSource;
  issuers: readonly BoardIssuer[];
};

type BoardSelection = {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
  boardTheme: ThemeTab;
};

const defaultThemeId = "k-semiconductors";

const themeTabs: readonly ThemeTab[] = [
  {
    id: "k-semiconductors",
    label: "한국 반도체",
    source: "dart",
    issuers: [
      {
        dartCorpCode: "00126380",
        displayName: "삼성전자",
        issuerCik: "00126380",
        market: "KR",
        symbol: "005930",
      },
      {
        dartCorpCode: "00164779",
        displayName: "SK하이닉스",
        issuerCik: "00164779",
        market: "KR",
        symbol: "000660",
      },
    ],
  },
  {
    id: "semiconductors",
    label: "미국 반도체",
    source: "sec",
    issuers: [
      { issuerCik: "0001045810", market: "US", symbol: "NVDA", displayName: "NVIDIA" },
      { issuerCik: "0000002488", market: "US", symbol: "AMD", displayName: "AMD" },
      { issuerCik: "0001730168", market: "US", symbol: "AVGO", displayName: "Broadcom" },
      { issuerCik: "0000723125", market: "US", symbol: "MU", displayName: "Micron" },
      { issuerCik: "0000050863", market: "US", symbol: "INTC", displayName: "Intel" },
    ],
  },
  {
    id: "ai-platforms",
    label: "AI 플랫폼",
    source: "sec",
    issuers: [
      { issuerCik: "0000789019", market: "US", symbol: "MSFT", displayName: "Microsoft" },
      { issuerCik: "0001652044", market: "US", symbol: "GOOGL", displayName: "Alphabet" },
      { issuerCik: "0001326801", market: "US", symbol: "META", displayName: "Meta Platforms" },
      { issuerCik: "0001018724", market: "US", symbol: "AMZN", displayName: "Amazon" },
    ],
  },
  {
    id: "energy",
    label: "정유/에너지",
    source: "sec",
    issuers: [
      { issuerCik: "0000034088", market: "US", symbol: "XOM", displayName: "Exxon Mobil" },
      { issuerCik: "0000093410", market: "US", symbol: "CVX", displayName: "Chevron" },
      { issuerCik: "0001163165", market: "US", symbol: "COP", displayName: "ConocoPhillips" },
      { issuerCik: "0000797468", market: "US", symbol: "OXY", displayName: "Occidental Petroleum" },
      { issuerCik: "0001035002", market: "US", symbol: "VLO", displayName: "Valero Energy" },
    ],
  },
];

async function selectedBoard(searchParams: SearchParams | undefined): Promise<BoardSelection> {
  const params = await searchParams;
  const themeParam = firstSearchParam(params?.theme);
  const tickerParam = firstSearchParam(params?.ticker)?.toUpperCase();
  const activeTheme = themeTabs.find((theme) => theme.id === themeParam) ?? themeTabs[0];
  const activeIssuer =
    activeTheme.issuers.find((issuer) => issuer.symbol.toUpperCase() === tickerParam) ??
    activeTheme.issuers[0];

  return {
    activeIssuer,
    activeTheme,
    boardTheme: {
      ...activeTheme,
      issuers: [activeIssuer],
    },
  };
}

function firstSearchParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function toDartIssuer(issuer: BoardIssuer): DartElestockIssuer {
  if (issuer.dartCorpCode === undefined) {
    throw new Error(`Missing OpenDART corp code for ${issuer.symbol}`);
  }

  return {
    corpCode: issuer.dartCorpCode,
    displayName: issuer.displayName,
    stockCode: issuer.symbol,
  };
}

async function openDartFixtureFetch(url: string | URL | Request): Promise<Response> {
  const corpCode = new URL(String(url)).searchParams.get("corp_code");
  const isSamsung = corpCode === "00126380";

  return new Response(
    JSON.stringify({
      status: "000",
      message: "정상",
      list: [
        {
          rcept_no: isSamsung ? "20260705000001" : "20260705000002",
          rcept_dt: isSamsung ? "20260704" : "20260703",
          corp_code: corpCode,
          corp_name: isSamsung ? "삼성전자" : "SK하이닉스",
          repror: isSamsung ? "홍길동" : "김하이닉",
          isu_exctv_rgist_at: "등기임원",
          isu_exctv_ofcps: isSamsung ? "대표이사" : "사장",
          isu_main_shrholdr: "-",
          sp_stock_lmp_cnt: isSamsung ? "10,000" : "5,000",
          sp_stock_lmp_irds_cnt: isSamsung ? "-1,200" : "300",
          sp_stock_lmp_rate: "0.01",
          sp_stock_lmp_irds_rate: isSamsung ? "-0.01" : "0.01",
        },
      ],
    }),
    {
      headers: { "content-type": "application/json" },
      status: 200,
    },
  );
}

function boardCacheKey(theme: ThemeTab): string {
  return `${theme.id}:${theme.issuers.map((issuer) => issuer.symbol).join(",")}`;
}

function themeHref(theme: ThemeTab): string {
  return issuerHref(theme, theme.issuers[0]);
}

function issuerHref(theme: ThemeTab, issuer: BoardIssuer): string {
  const params = new URLSearchParams();
  if (theme.id !== defaultThemeId) {
    params.set("theme", theme.id);
  }
  params.set("ticker", issuer.symbol);

  return `/?${params.toString()}`;
}

type BoardRowViewModel = {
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
  COP: "conocophillips.com",
  CVX: "chevron.com",
  GOOGL: "abc.xyz",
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

function rowsForBoard(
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
  if (row.transactionCategory === "excluded") {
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

function issuerDisplayName(symbol: string, fallbackName: string): string {
  return tickerKoreanNames[symbol] ?? fallbackName;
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

function tickerAvatarSrc(ticker: string): string {
  const label = tickerAvatarLabel(ticker);
  const palette = tickerAvatarPalette[label] ?? {
    background: "#F3F4F6",
    foreground: "#374151",
  };
  const fontSize = label.length > 3 ? 8 : label.length > 2 ? 9 : 10;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="16" fill="${palette.background}"/><text x="16" y="20.5" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${palette.foreground}">${escapeSvg(label)}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function tickerLogoUrl(ticker: string): string | null {
  const normalized = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const domain = tickerLogoDomains[normalized] ?? tickerLogoDomains[tickerAvatarLabel(ticker)];
  return domain === undefined
    ? null
    : `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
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

  return `${days}일 전`;
}

function daysBetweenKstDates(value: Date, base: Date): number {
  const valueDay = startOfKstDate(value).getTime();
  const baseDay = startOfKstDate(base).getTime();

  return Math.max(0, Math.floor((baseDay - valueDay) / 86_400_000));
}

function startOfKstDate(value: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Seoul",
    year: "numeric",
  }).formatToParts(value);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);

  return new Date(Date.UTC(year, month - 1, day));
}

function formatKstDate(value: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "long",
    day: "2-digit",
  }).format(value);
}
