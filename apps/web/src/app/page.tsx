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

        <section aria-labelledby="market-baselines-title" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="market-baselines-title" className="text-base font-semibold">
              주요 시장 기준선
            </h2>
            <p className="text-sm text-zinc-500">{latestObservedLabel(baselines)}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {baselines.map((baseline) => (
              <MarketBaselineCard key={baseline.id} baseline={baseline} />
            ))}
          </div>
        </section>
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

function MarketBaselineCard({ baseline }: { baseline: MarketBaselineBoardItem }) {
  return (
    <article className="min-h-36 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium text-zinc-700">{baseline.displayName}</h3>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {baseline.value === null ? "--" : formatValue(baseline.value)}
          </p>
        </div>
        <StatusBadge status={baseline.freshnessStatus} />
      </div>

      <div className="mt-4 flex flex-col gap-1 text-sm">
        <p className={changeClassName(baseline.changePercent)}>
          {formatChangePercent(baseline.changePercent)}
        </p>
        <p className="text-zinc-500">{observedAtLabel(baseline)}</p>
        {baseline.message === null ? null : (
          <p className="text-zinc-500">{baseline.message}</p>
        )}
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: MarketBaselineBoardItem["freshnessStatus"] }) {
  const tone =
    status === "fresh"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "missing" || status === "failed"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <span className={`rounded border px-2 py-1 text-xs font-medium ${tone}`}>
      {statusLabel(status)}
    </span>
  );
}

function formatValue(value: string): string {
  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(parsed)
    : value;
}

function formatChangePercent(changePercent: string | null): string {
  if (changePercent === null) {
    return "전일 대비 --";
  }

  const parsed = Number(changePercent);
  if (!Number.isFinite(parsed)) {
    return `전일 대비 ${changePercent}%`;
  }

  const sign = parsed > 0 ? "+" : "";
  return `전일 대비 ${sign}${parsed.toFixed(2)}%`;
}

function changeClassName(changePercent: string | null): string {
  const parsed = changePercent === null ? null : Number(changePercent);
  if (parsed === null || !Number.isFinite(parsed) || parsed === 0) {
    return "text-zinc-500";
  }

  return parsed > 0 ? "text-rose-600" : "text-blue-600";
}

function observedAtLabel(baseline: MarketBaselineBoardItem): string {
  if (baseline.observedAt === null) {
    return "관측 시각 없음";
  }

  return `관측 ${formatKstDateTime(baseline.observedAt)}`;
}

function latestObservedLabel(baselines: MarketBaselineBoardItem[]): string {
  const latest = baselines
    .map((baseline) => baseline.observedAt)
    .filter((observedAt): observedAt is Date => observedAt !== null)
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return latest === undefined ? "최신 관측 없음" : `최근 관측 ${formatKstDateTime(latest)}`;
}

function formatKstDateTime(value: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function statusLabel(status: MarketBaselineBoardItem["freshnessStatus"]): string {
  if (status === "fresh") {
    return "정상";
  }

  if (status === "delayed") {
    return "지연";
  }

  if (status === "stale") {
    return "오래됨";
  }

  if (status === "missing") {
    return "없음";
  }

  return "실패";
}
