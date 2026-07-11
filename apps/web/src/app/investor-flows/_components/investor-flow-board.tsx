import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import type { InvestorFlowBoard as InvestorFlowBoardModel } from "../_lib/data.ts";
import { InvestorFlowChart } from "./investor-flow-chart.tsx";
import { InvestorFlowSummary } from "./investor-flow-summary.tsx";

export function InvestorFlowBoard({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="border-b border-border bg-muted/30 px-4 pt-3">
        <MarketTabs board={board} />

        <div className="flex flex-wrap items-center gap-2 py-3">
          <PeriodSelector board={board} />
          <RangeNavigator board={board} />
        </div>
      </div>

      {board.status === "fresh" ? (
        <div className="p-4">
          <InvestorFlowChart board={board} />
          <InvestorFlowSummary board={board} />
        </div>
      ) : (
        <div className="flex min-h-[260px] items-center justify-center px-4 py-10 text-sm font-medium text-muted-foreground">
          {board.message ?? "수급 데이터 없음"}
        </div>
      )}
    </section>
  );
}

function MarketTabs({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <Tabs value={board.market} className="overflow-visible">
      <TabsList
        aria-label="시장 선택"
        className="h-9 w-fit justify-start gap-5 overflow-visible bg-transparent p-0"
        variant="line"
      >
        {board.markets.map((market) => (
          <TabsTrigger
            asChild
            className="h-9 flex-none! shrink-0 rounded-none px-0 text-sm font-semibold text-muted-foreground after:!bottom-0 after:!h-0.5 after:bg-foreground data-[state=active]:text-foreground data-[state=active]:after:opacity-100"
            key={market.value}
            value={market.value}
          >
            <a href={market.href}>{market.label}</a>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function PeriodSelector({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <nav
      aria-label="수급 집계 단위"
      className="inline-flex items-center overflow-hidden rounded-md border border-border text-xs font-semibold"
    >
      {board.period.options.map((option) => {
        const isActive = option.value === board.period.value;

        if (isActive) {
          return (
            <span
              aria-current="page"
              className="inline-flex min-w-11 items-center justify-center bg-muted px-2.5 py-1.5 text-foreground"
              key={option.value}
            >
              {option.label}
            </span>
          );
        }

        return (
          <a
            className="inline-flex min-w-11 items-center justify-center px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            href={option.href}
            key={option.value}
          >
            {option.label}
          </a>
        );
      })}
    </nav>
  );
}

function RangeNavigator({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <nav
      aria-label="수급 표시 구간"
      className="inline-flex items-center overflow-hidden rounded-md border border-border text-xs font-semibold"
    >
      <NavigationButton direction="previous" href={board.navigation.previousHref} />
      <span className="w-36 whitespace-nowrap border-x border-border px-3 py-1.5 text-center tabular-nums text-muted-foreground sm:w-44">
        {board.navigation.label}
      </span>
      <NavigationButton direction="next" href={board.navigation.nextHref} />
    </nav>
  );
}

function NavigationButton({
  direction,
  href,
}: {
  direction: "previous" | "next";
  href: string | null;
}) {
  const label = direction === "previous" ? "이전" : "다음";

  if (href === null) {
    return (
      <span
        aria-disabled="true"
        className="inline-flex min-w-12 cursor-not-allowed items-center justify-center px-2.5 py-1.5 text-muted-foreground/45"
      >
        {label}
      </span>
    );
  }

  return (
    <a
      className="inline-flex min-w-12 items-center justify-center px-2.5 py-1.5 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      href={href}
    >
      {label}
    </a>
  );
}
