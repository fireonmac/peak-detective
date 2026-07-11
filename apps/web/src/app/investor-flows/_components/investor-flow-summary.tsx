import type { InvestorFlowBoard as InvestorFlowBoardModel } from "../_lib/data.ts";

export function InvestorFlowSummary({ board }: { board: InvestorFlowBoardModel }) {
  const summary = board.investors.map((investor) => {
    let totalBuy = 0;
    let totalSell = 0;
    let totalNet = 0;
    let hasData = false;

    for (const row of board.rows) {
      const val = row.values[investor.key];
      if (val) {
        if (val.buyAmountEokKrw !== null) {
          totalBuy += val.buyAmountEokKrw;
          hasData = true;
        }
        if (val.sellAmountEokKrw !== null) {
          totalSell += val.sellAmountEokKrw;
          hasData = true;
        }
        if (val.netBuyAmountEokKrw !== null) {
          totalNet += val.netBuyAmountEokKrw;
          hasData = true;
        }
      }
    }

    const totalTraded = totalBuy + totalSell;

    return {
      key: investor.key,
      label: investor.label,
      totalBuy: hasData ? totalBuy : null,
      totalSell: hasData ? totalSell : null,
      totalNet: hasData ? totalNet : null,
      totalTraded: hasData ? totalTraded : null,
    };
  });

  const firstDate = board.rows[0]?.rangeStart;
  const lastDate = board.rows.at(-1)?.rangeEnd;
  const dateRangeLabel = firstDate && lastDate ? `${firstDate} ~ ${lastDate}` : "";

  return (
    <div className="mt-6 border-t border-border/70 pt-4 text-xs">
      <div className="mb-2 flex flex-col gap-1 px-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="font-semibold text-foreground">기간 누적 수급</h3>
        {dateRangeLabel && (
          <span className="font-mono text-[11px] font-medium text-muted-foreground">
            {`${dateRangeLabel} (${board.period.label})`}
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-md border border-border/60 bg-background">
        <div className="hidden grid-cols-[minmax(92px,1fr)_minmax(104px,0.9fr)_repeat(3,minmax(92px,0.8fr))] border-b border-border/50 bg-muted/20 px-3 py-2 text-[10px] font-semibold text-muted-foreground sm:grid">
          <span>주체</span>
          <span className="text-right">순매수</span>
          <span className="text-right">매수</span>
          <span className="text-right">매도</span>
          <span className="text-right">거래대금</span>
        </div>
        {summary.map((item) => {
          const isNetPositive = item.totalNet !== null && item.totalNet > 0;
          const isNetNegative = item.totalNet !== null && item.totalNet < 0;

          let netSignColorClass = "text-muted-foreground";
          if (isNetPositive) {
            netSignColorClass = "text-up";
          } else if (isNetNegative) {
            netSignColorClass = "text-down";
          }

          const indicatorColor =
            item.key === "individual"
              ? "var(--chart-individual)"
              : item.key === "foreign"
              ? "var(--chart-foreign)"
              : item.key === "institution_total"
              ? "var(--chart-institution)"
              : "var(--chart-pension)";

          return (
            <div
              key={item.key}
              className="grid gap-2 border-t border-border/40 px-3 py-2.5 first:border-t-0 sm:grid-cols-[minmax(92px,1fr)_minmax(104px,0.9fr)_repeat(3,minmax(92px,0.8fr))] sm:items-center sm:gap-3"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-[2px] opacity-80"
                  style={{ backgroundColor: indicatorColor }}
                />
                <span className="font-semibold text-foreground/90">{item.label}</span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:contents">
                <NetSummaryAmount
                  label="순매수"
                  signColorClass={netSignColorClass}
                  value={item.totalNet}
                />
                <SummaryAmount label="매수" value={formatEokKrw(item.totalBuy)} />
                <SummaryAmount label="매도" value={formatEokKrw(item.totalSell)} />
                <SummaryAmount label="거래대금" value={formatEokKrw(item.totalTraded)} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NetSummaryAmount({
  label,
  signColorClass,
  value,
}: {
  label: string;
  signColorClass: string;
  value: number | null;
}) {
  const sign = value === null || value === 0 ? "" : value > 0 ? "+" : "-";
  const amount = value === null ? "-" : `${Math.abs(Math.round(value)).toLocaleString("ko-KR")}억`;
  const accessibleValue = `${label} ${sign}${amount}`;

  return (
    <div className="flex items-baseline justify-between gap-2 sm:block sm:text-right">
      <span className="text-[10px] font-medium text-muted-foreground sm:hidden">
        {label}
      </span>
      <span
        aria-label={accessibleValue}
        className="font-mono text-sm font-semibold tabular-nums text-foreground sm:text-xs"
      >
        {sign && <span className={signColorClass}>{sign}</span>}
        {amount}
      </span>
    </div>
  );
}

function SummaryAmount({
  className = "text-foreground/85",
  label,
  value,
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 sm:block sm:text-right">
      <span className="text-[10px] font-medium text-muted-foreground sm:hidden">
        {label}
      </span>
      <span className={`font-mono font-semibold tabular-nums ${className}`}>
        {value}
      </span>
    </div>
  );
}

function formatEokKrw(value: number | null): string {
  if (value === null) {
    return "-";
  }

  return `${Math.round(value).toLocaleString("ko-KR")}억`;
}
