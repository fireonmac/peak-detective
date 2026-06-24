import type { MarketBaselineBoardItem } from "@peak-detective/market-baselines";
import {
  createMarketBaselineBoardService,
  createMissingMarketBaselineBoard,
} from "@peak-detective/market-baselines";
import {
  DrizzleIndicatorObservationRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";
import { MarketBaselineBoardSection } from "./market-baseline-board.tsx";

export const dynamic = "force-dynamic";

export default async function Home() {
  const baselines = await loadMarketBaselineBoard();

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-6 text-zinc-950 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-2 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-zinc-500">고점탐정</p>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
              오늘의 수사 현황
            </h1>
          </div>
          <p className="text-sm text-zinc-500">
            주요 시장 기준선 {baselines.length}개
          </p>
        </header>

        <MarketBaselineBoardSection baselines={baselines} />
      </div>
    </main>
  );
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
