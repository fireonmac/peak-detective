import type { InsiderTradeRadarCard } from "@peak-detective/insider-trades";
import { Card, CardContent } from "@/components/ui/card";

export function InsiderTradeRadarSection({
  radar,
}: {
  radar: InsiderTradeRadarCard;
}) {
  return (
    <section aria-labelledby="insider-trade-radar-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="insider-trade-radar-title" className="text-base font-semibold">
          첫 과열 단서
        </h2>
        <p className="text-sm text-muted-foreground">{latestTransactionLabel(radar)}</p>
      </div>

      <Card className="rounded-lg border border-border py-0 ring-0" role="article">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-semibold">{radar.title}</h3>
                <StatusBadge status={radar.status} label={radar.statusLabel} />
              </div>
              <p className="mt-2 text-sm font-medium text-foreground">{radar.summary}</p>
              <p className="mt-3 text-sm text-muted-foreground">{radar.counterEvidence}</p>
              <p className="mt-3 text-xs text-muted-foreground">{radar.sourceLabel}</p>
            </div>

            <dl className="grid min-w-72 grid-cols-3 gap-2 text-sm">
              <Metric label="적격 매도" value={`${radar.eligibleSaleCount}건`} />
              <Metric label="예정 거래" value={`${radar.plannedSaleCount}건`} />
              <Metric label="내부자 매수" value={`${radar.purchaseEvidenceCount}건`} />
            </dl>
          </div>

          {radar.transactions.length === 0 ? (
            <p className="mt-4 rounded border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              최근 {radar.windowDays}일 표시할 적격 매도 거래가 없습니다.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border border-t border-border">
              {radar.transactions.map((transaction) => (
                <li
                  className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_auto_auto]"
                  key={transaction.id}
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {transaction.ownerName ?? "보고자 미상"}
                    </p>
                    <p className="text-muted-foreground">
                      {formatKstDate(transaction.transactionDate)} · 코드 {transaction.transactionCode}
                      {transaction.plannedStatus === "yes" ? " · 10b5-1" : ""}
                    </p>
                  </div>
                  <p className="tabular-nums text-foreground">
                    {formatShares(transaction.shares)}주
                  </p>
                  <p className="font-medium tabular-nums text-foreground">
                    {formatUsd(transaction.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function StatusBadge({
  status,
  label,
}: {
  status: InsiderTradeRadarCard["status"];
  label: string;
}) {
  const tone =
    status === "active" || status === "watch"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : status === "failed"
        ? "border-destructive/30 bg-destructive/10 text-destructive"
        : "border-border bg-muted text-muted-foreground";

  return <span className={`rounded border px-2 py-1 text-xs font-medium ${tone}`}>{label}</span>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-border bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function formatShares(value: string | null): string {
  if (value === null) {
    return "--";
  }

  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(parsed)
    : value;
}

function formatUsd(value: string | null): string {
  if (value === null) {
    return "금액 산출 불가";
  }

  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(parsed)}`
    : value;
}

function latestTransactionLabel(radar: InsiderTradeRadarCard): string {
  if (radar.latestTransactionDate === null) {
    return "최근 거래 없음";
  }

  return `최근 거래 ${formatKstDate(radar.latestTransactionDate)}`;
}

function formatKstDate(value: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}
