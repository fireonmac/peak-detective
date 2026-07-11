import type { InsiderSaleBoard } from "@peak-detective/insider-trades";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { formatKstDate } from "@/lib/format/date.ts";
import { cn } from "@/lib/utils.ts";
import type { BoardIssuer } from "../_lib/config.ts";
import { rowsForBoard } from "../_lib/view-model.ts";
import { BoardRows } from "./insider-trades-board-row.tsx";

const boardColumns = ["종목", "관계자", "규모", "사유", "거래일"];
const boardGridColumns =
  "grid-cols-[minmax(150px,1.15fr)_minmax(260px,2fr)_minmax(120px,0.85fr)_minmax(110px,0.65fr)_minmax(86px,0.45fr)]";
const skeletonRows = Array.from({ length: 6 }, (_, index) => `insider-board-loading-row-${index + 1}`);

export async function BoardTable({
  activeIssuer,
  boardPromise,
}: {
  activeIssuer: BoardIssuer | null;
  boardPromise: Promise<InsiderSaleBoard>;
}) {
  const board = await boardPromise;
  const rows = rowsForBoard(board, activeIssuer);

  return (
    <BoardTableFrame>
      <BoardHeader />

      {rows.length === 0 ? (
        <BoardEmptyState board={board} />
      ) : (
        <BoardRows gridClassName={boardGridColumns} rows={rows} />
      )}

      <BoardWindowFooter board={board} />
    </BoardTableFrame>
  );
}

export function BoardTableSkeleton() {
  return (
    <BoardTableFrame>
      <BoardHeader />

      <div className="divide-y divide-border bg-background">
        {skeletonRows.map((row) => (
          <div
            key={row}
            className={`grid min-h-14 ${boardGridColumns} items-center gap-3 px-4 py-2 sm:px-5`}
          >
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-24 rounded-sm" />
              <Skeleton className="h-2.5 w-20 rounded-sm" />
            </div>
            <Skeleton className="h-3 w-20 rounded-sm" />
            <Skeleton className="h-3 w-16 rounded-sm" />
            <Skeleton className="h-3 w-12 rounded-sm" />
            <Skeleton className="h-3 w-16 rounded-sm" />
          </div>
        ))}
      </div>
      <div className="border-t border-border bg-background px-4 py-2 sm:px-5">
        <Skeleton className="ml-auto h-2.5 w-72 rounded-sm" />
      </div>
    </BoardTableFrame>
  );
}

function BoardWindowFooter({ board }: { board: InsiderSaleBoard }) {
  const observedFrom = board.observedFrom;
  const windowDays = board.windowDays;
  const windowLabel = windowDays === undefined
    ? "거래일 기준 저장 원장"
    : `거래일 기준 최근 ${formatWindowDays(windowDays)}`;
  const footerLabel = observedFrom === undefined
    ? windowLabel
    : `${windowLabel} (${formatKstDate(observedFrom)}~${formatKstDate(board.observedAt)})`;

  return (
    <div className="border-t border-border bg-background px-4 py-2 text-right text-[11px] leading-4 text-muted-foreground/80 sm:px-5">
      {footerLabel}
    </div>
  );
}

function formatWindowDays(windowDays: number): string {
  if (windowDays === 365) {
    return "1년";
  }

  return `${windowDays}일`;
}

function BoardTableFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-h-[min(560px,calc(100vh-260px))] overflow-auto">
      <div className="min-w-230">
        {children}
      </div>
    </div>
  );
}

function BoardEmptyState({ board }: { board: InsiderSaleBoard }) {
  const isFailed = board.status === "failed";

  return (
    <div className="bg-background px-4 py-8 sm:px-5">
      <div className="mx-auto flex max-w-md flex-col items-center gap-2 text-center">
        <p
          className={
            isFailed
              ? "text-sm font-semibold text-foreground"
              : "text-sm font-medium text-muted-foreground"
          }
        >
          {isFailed ? "데이터 조회 실패" : "표시할 거래 없음"}
        </p>
      </div>
    </div>
  );
}

function BoardHeader() {
  return (
    <div
      className={cn(
        "sticky top-0 z-10 grid h-10 items-center gap-3 border-b border-border bg-muted/95 px-4 text-xs font-semibold text-muted-foreground backdrop-blur sm:px-5",
        boardGridColumns,
      )}
    >
      {boardColumns.map((column) => (
        <span key={column}>{column}</span>
      ))}
    </div>
  );
}
