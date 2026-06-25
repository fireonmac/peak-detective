import type { MarketBaselineBoardItem } from "@peak-detective/market-baselines";
import {
  createMarketBaselineBoardService,
  createMissingMarketBaselineBoard,
} from "@peak-detective/market-baselines";
import type { InsiderTradeRadarCard } from "@peak-detective/insider-trades";
import {
  createInsiderTradeRadarService,
  createMissingInsiderTradeRadarCard,
} from "@peak-detective/insider-trades";
import {
  DrizzleIndicatorObservationRepository,
  DrizzleInsiderTransactionRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { InsiderTradeRadarSection } from "./insider-trade-radar.tsx";
import { MarketBaselineBoardSection } from "./market-baseline-board.tsx";
import { PageShell } from "./page-shell.tsx";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [baselines, insiderTradeRadar] = await Promise.all([
    loadMarketBaselineBoard(),
    loadInsiderTradeRadar(),
  ]);

  return (
    <HomeContent baselines={baselines} insiderTradeRadar={insiderTradeRadar} />
  );
}

export function HomeContent({
  baselines,
  insiderTradeRadar,
}: {
  baselines: MarketBaselineBoardItem[];
  insiderTradeRadar: InsiderTradeRadarCard;
}) {
  return (
    <PageShell
      brandName="고점탐정"
      summary={`기준선 ${baselines.length}개 · 첫 단서 1개`}
      title="오늘의 수사 현황"
    >
      <MarketBaselineBoardSection baselines={baselines} />
      <InsiderTradeRadarSection radar={insiderTradeRadar} />
    </PageShell>
  );
}

async function loadInsiderTradeRadar(): Promise<InsiderTradeRadarCard> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const db = createDbClient(pool);
    const service = createInsiderTradeRadarService(
      new DrizzleInsiderTransactionRepository(db),
    );
    return await service.getInsiderTradeRadar();
  } catch {
    return createMissingInsiderTradeRadarCard();
  } finally {
    await pool?.end();
  }
}

async function loadMarketBaselineBoard(): Promise<MarketBaselineBoardItem[]> {
  let pool: ReturnType<typeof createPool> | null = null;

  try {
    pool = createPool();
    const db = createDbClient(pool);
    const service = createMarketBaselineBoardService(
      new DrizzleIndicatorObservationRepository(db),
    );
    return await service.getMarketBaselineBoard();
  } catch {
    return createMissingMarketBaselineBoard();
  } finally {
    await pool?.end();
  }
}
