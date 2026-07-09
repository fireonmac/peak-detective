import { formatKstDateTime } from "@/lib/format/date.ts";
import type { InvestorFlowBoard as InvestorFlowBoardModel } from "../_lib/data.ts";
import { InvestorFlowChart } from "./investor-flow-chart.tsx";

export function InvestorFlowBoard({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">KOSPI 일간 수급</p>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            {board.receivedAt === null ? "수신 기록 없음" : `${formatKstDateTime(board.receivedAt)} 수신`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RangeNavigator board={board} />
          <StatusBadge status={board.status} />
        </div>
      </div>

      {board.status === "fresh" ? (
        <div className="p-4">
          <InvestorFlowChart board={board} />
        </div>
      ) : (
        <div className="flex min-h-[260px] items-center justify-center px-4 py-10 text-sm font-medium text-muted-foreground">
          {board.message ?? "수급 데이터 없음"}
        </div>
      )}
    </section>
  );
}

function RangeNavigator({ board }: { board: InvestorFlowBoardModel }) {
  return (
    <nav
      aria-label="수급 표시 구간"
      className="inline-flex items-center overflow-hidden rounded-md border border-border text-xs font-semibold"
    >
      <NavigationButton direction="previous" href={board.navigation.previousHref} />
      <span className="min-w-24 border-x border-border px-3 py-1.5 text-center text-muted-foreground">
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

function StatusBadge({ status }: { status: InvestorFlowBoardModel["status"] }) {
  const label = status === "fresh" ? "fresh" : status;

  return (
    <span className="inline-flex w-fit items-center rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground">
      {label}
    </span>
  );
}
