import { Suspense } from "react";
import type { InsiderSaleBoard } from "@peak-detective/insider-trades";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip.tsx";
import {
  issuerHref,
  themeHref,
  themeTabs,
  type BoardIssuer,
  type ThemeTab,
} from "./ownership-board-config.ts";
import {
  issuerDisplayName,
  rowsForBoard,
  tickerAvatarSrc,
  tickerLogoUrl,
} from "./ownership-board-view-model.ts";

const boardColumns = ["종목", "관계자", "규모", "사유", "거래일"];
const boardGridColumns =
  "grid-cols-[minmax(150px,1.15fr)_minmax(260px,2fr)_minmax(120px,0.85fr)_minmax(110px,0.65fr)_minmax(86px,0.45fr)]";
const skeletonRows = Array.from({ length: 6 }, (_, index) => `insider-board-loading-row-${index + 1}`);

export function InsiderOwnershipBoard({
  activeIssuer,
  activeTheme,
  boardPromise,
}: {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
  boardPromise: Promise<InsiderSaleBoard>;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <BoardControls activeIssuer={activeIssuer} activeTheme={activeTheme} />

      <Suspense fallback={<BoardTableSkeleton />}>
        <BoardTable activeIssuer={activeIssuer} boardPromise={boardPromise} />
      </Suspense>
    </section>
  );
}

function BoardControls({
  activeIssuer,
  activeTheme,
}: {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
}) {
  return (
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
                    "inline-flex min-h-7 items-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-[11px] font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    isActive
                      ? "bg-muted text-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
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
