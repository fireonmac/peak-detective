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

export const dynamic = "force-dynamic";

export default async function Home() {
  const [baselines, insiderTradeRadar] = await Promise.all([
    loadMarketBaselineBoard(),
    loadInsiderTradeRadar(),
  ]);

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">고점탐정</p>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
              오늘의 수사 현황
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">기준선 {baselines.length}개 · 첫 단서 1개</p>
        </header>

        <InsiderTradeRadarSection radar={insiderTradeRadar} />
        <MarketBaselineBoardSection baselines={baselines} />
      </div>
    </main>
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
