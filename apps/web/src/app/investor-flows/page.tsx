import { InvestorFlowBoard } from "./_components/investor-flow-board.tsx";
import { getInvestorFlowBoard } from "./_lib/data.ts";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type InvestorFlowsPageProps = {
  searchParams?: SearchParams;
};

export default async function InvestorFlowsPage({ searchParams }: InvestorFlowsPageProps = {}) {
  const board = await getInvestorFlowBoard(parseOffset(await searchParams));

  return (
    <main aria-label="수급 손바뀜" className="space-y-3">
      <h1 id="investor-flows-title" className="sr-only">
        수급 손바뀜
      </h1>

      <p className="px-1 text-sm font-semibold text-foreground">수급 손바뀜</p>

      <InvestorFlowBoard board={board} />
    </main>
  );
}

function parseOffset(searchParams: Awaited<SearchParams> | undefined): number {
  const rawOffset = Array.isArray(searchParams?.offset)
    ? searchParams.offset[0]
    : searchParams?.offset;
  const offset = Number(rawOffset ?? 0);

  if (!Number.isFinite(offset) || offset < 0) {
    return 0;
  }

  return Math.floor(offset);
}
