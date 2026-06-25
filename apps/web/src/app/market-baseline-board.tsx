import type { MarketBaselineBoardItem } from "@peak-detective/market-baselines";
import { Card, CardContent } from "@/components/ui/card";

export function MarketBaselineBoardSection({
  baselines,
}: {
  baselines: MarketBaselineBoardItem[];
}) {
  return (
    <section aria-labelledby="market-baselines-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="market-baselines-title" className="text-base font-semibold">
          주요 시장 기준선
        </h2>
        <p className="text-sm text-muted-foreground">{latestObservedLabel(baselines)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {baselines.map((baseline) => (
          <MarketBaselineCard key={baseline.id} baseline={baseline} />
        ))}
      </div>
    </section>
  );
}

function MarketBaselineCard({ baseline }: { baseline: MarketBaselineBoardItem }) {
  return (
    <Card className="min-h-36 rounded-lg border border-border py-0 ring-0" role="article">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">{baseline.displayName}</h3>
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
          <MarketBaselineSparkline baseline={baseline} />
          <p className="text-muted-foreground">{observedAtLabel(baseline)}</p>
          {baseline.message === null ? null : (
            <p className="text-muted-foreground">{baseline.message}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MarketBaselineSparkline({
  baseline,
}: {
  baseline: MarketBaselineBoardItem;
}) {
  if (baseline.sparkline.length < 2) {
    return <p className="text-xs text-muted-foreground">30일 흐름 없음</p>;
  }

  return (
    <svg
      aria-label={`${baseline.displayName} 30일 흐름`}
      className={`h-10 w-full ${sparklineClassName(baseline.changePercent)}`}
      preserveAspectRatio="none"
      role="img"
      viewBox="0 0 100 32"
    >
      <polyline
        fill="none"
        points={sparklinePoints(baseline.sparkline)}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StatusBadge({ status }: { status: MarketBaselineBoardItem["freshnessStatus"] }) {
  const tone =
    status === "fresh"
      ? "border-success/35 bg-success/10 text-foreground"
      : status === "missing" || status === "failed"
        ? "border-destructive/30 bg-destructive/10 text-destructive"
        : "border-border bg-muted text-muted-foreground";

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
    return "text-muted-foreground";
  }

  return "text-foreground";
}

function sparklineClassName(changePercent: string | null): string {
  const parsed = changePercent === null ? null : Number(changePercent);
  if (parsed === null || !Number.isFinite(parsed) || parsed === 0) {
    return "text-muted-foreground";
  }

  return "text-muted-foreground";
}

function sparklinePoints(
  points: MarketBaselineBoardItem["sparkline"],
): string {
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  return points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * 100;
      const y = range === 0 ? 16 : 30 - ((point.value - min) / range) * 28;
      return `${roundCoordinate(x)},${roundCoordinate(y)}`;
    })
    .join(" ");
}

function roundCoordinate(value: number): string {
  const fixed = value.toFixed(2);
  return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed.replace(/0$/, "");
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
