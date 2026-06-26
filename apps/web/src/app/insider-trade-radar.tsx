import type { InsiderTradeRadarCard } from "@peak-detective/insider-trades";
import { Badge } from "@/components/ui/badge";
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
            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="wrap-break-word text-xl font-semibold">{radar.title}</h3>
                <Badge variant={badgeVariantFor(radar.status)}>{radar.statusLabel}</Badge>
              </div>
              <p className="mt-2 wrap-break-word text-sm font-medium text-foreground">{radar.summary}</p>
              <p className="mt-3 wrap-break-word text-sm text-muted-foreground">{radar.counterEvidence}</p>
              <p className="mt-3 wrap-break-word text-xs text-muted-foreground">{radar.sourceLabel}</p>
            </div>

            <dl className="grid w-full min-w-0 grid-cols-3 gap-2 text-sm lg:w-auto lg:min-w-72">
              <Metric label="적격 매도" value={`${radar.eligibleSaleCount}건`} />
              <Metric label="예정 거래" value={`${radar.plannedSaleCount}건`} />
              <Metric label="내부자 매수" value={`${radar.purchaseEvidenceCount}건`} />
            </dl>
          </div>

          {radar.transactions.length === 0 ? (
            <p className="mt-4 wrap-break-word rounded border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              {emptyTransactionMessage(radar)}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border border-t border-border">
              {radar.transactions.map((transaction) => (
                <li
                  className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_auto_auto]"
                  key={transaction.id}
                >
                  <div className="min-w-0">
                    <p className="wrap-break-word font-medium text-foreground">
                      {transaction.ownerName ?? "보고자 미상"}
                    </p>
                    <p className="wrap-break-word text-muted-foreground">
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

function emptyTransactionMessage(radar: InsiderTradeRadarCard): string {
  switch (radar.status) {
    case "failed":
      return "내부자 거래 데이터를 확인하지 못했습니다. 원천 DB 조회가 회복되면 다시 표시합니다.";
    case "missing":
      return `최근 ${radar.windowDays}일 새 신고가 없어 표시할 적격 매도 거래가 없습니다.`;
    case "active":
    case "quiet":
    case "watch":
      return `최근 ${radar.windowDays}일 표시할 적격 매도 거래가 없습니다.`;
  }
}

function badgeVariantFor(status: InsiderTradeRadarCard["status"]): "destructive" | "outline" {
  switch (status) {
    case "active":
    case "failed":
    case "watch":
      return "destructive";
    case "missing":
    case "quiet":
      return "outline";
  }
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
