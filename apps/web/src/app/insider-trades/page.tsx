import { InsiderTradesBoard } from "./_components/insider-trades-board.tsx";
import { selectedBoard, type SearchParams } from "./_lib/config.ts";
import { getInsiderSaleBoard } from "./_lib/data.ts";

export const dynamic = "force-dynamic";

type InsiderTradesPageProps = {
  searchParams?: SearchParams;
};

export default async function InsiderTradesPage({ searchParams }: InsiderTradesPageProps = {}) {
  const { activeIssuer, activeTheme, boardTheme } = await selectedBoard(searchParams);
  const boardPromise = getInsiderSaleBoard(boardTheme);

  return (
    <main aria-label="내부자 매수·매도 전광판" className="space-y-3">
      <h1 id="insider-board-title" className="sr-only">
        내부자 매수·매도 전광판
      </h1>

      <p className="px-1 text-sm font-semibold text-foreground">내부자 매수·매도</p>

      <InsiderTradesBoard
        activeIssuer={activeIssuer}
        activeTheme={activeTheme}
        boardPromise={boardPromise}
      />
    </main>
  );
}
