import { Suspense } from "react";
import type { InsiderSaleBoard } from "@peak-detective/insider-trades";
import type { BoardIssuer, ThemeTab } from "../_lib/config.ts";
import { BoardControls } from "./insider-trades-board-controls.tsx";
import { BoardTable, BoardTableSkeleton } from "./insider-trades-board-table.tsx";

export function InsiderTradesBoard({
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
