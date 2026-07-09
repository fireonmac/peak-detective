import { InvestorFlowBoard } from "./_components/investor-flow-board.tsx";
import {
  getInvestorFlowBoard,
  type InvestorFlowMarket,
  type InvestorFlowPeriod,
} from "./_lib/data.ts";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type InvestorFlowsPageProps = {
  searchParams?: SearchParams;
};

export default async function InvestorFlowsPage({ searchParams }: InvestorFlowsPageProps = {}) {
  const params = await searchParams;
  const board = await getInvestorFlowBoard({
    market: parseMarket(params),
    offset: parseOffset(params),
    period: parsePeriod(params),
  });

  return (
    <main aria-label="시장 수급" className="space-y-3">
      <h1 id="investor-flows-title" className="sr-only">
        시장 수급
      </h1>

      <p className="px-1 text-sm font-semibold text-foreground">시장 수급</p>

      <InvestorFlowBoard board={board} />
    </main>
  );
}

function parseMarket(searchParams: Awaited<SearchParams> | undefined): InvestorFlowMarket {
  const rawMarket = Array.isArray(searchParams?.market)
    ? searchParams.market[0]
    : searchParams?.market;

  if (rawMarket?.toUpperCase() === "KOSDAQ") {
    return "KOSDAQ";
  }

  return "KOSPI";
}

function parsePeriod(searchParams: Awaited<SearchParams> | undefined): InvestorFlowPeriod {
  const rawPeriod = Array.isArray(searchParams?.period)
    ? searchParams.period[0]
    : searchParams?.period;

  if (rawPeriod === "weekly" || rawPeriod === "monthly") {
    return rawPeriod;
  }

  return "daily";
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
