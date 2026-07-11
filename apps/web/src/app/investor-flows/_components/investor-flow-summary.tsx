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
        }
        if (val.netBuyAmountEokKrw !== null) {
          totalNet += val.netBuyAmountEokKrw;
        }
      }
    }

    const totalTraded = totalBuy + totalSell;
    const buyRatio = totalTraded > 0 ? (totalBuy / totalTraded) * 100 : 50;

    return {
      key: investor.key,
      label: investor.label,
      totalBuy: hasData ? totalBuy : null,
      totalSell: hasData ? totalSell : null,
      totalNet: hasData ? totalNet : null,
      buyRatio,
      totalTraded: hasData ? totalTraded : null,
    };
  });

  const firstDate = board.rows[0]?.rangeStart;
  const lastDate = board.rows.at(-1)?.rangeEnd;
  const dateRangeLabel = firstDate && lastDate ? `${firstDate} ~ ${lastDate}` : "";

  return (
    <div className="mt-8 border-t border-border/60 pt-6 space-y-4 text-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-1">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold text-foreground">기간 누적 수급</h3>
          <p className="text-[10px] text-muted-foreground">선택된 기간 동안 누적된 매수/매도 대금 합산 정보입니다.</p>
        </div>
        {dateRangeLabel && (
          <span className="inline-flex items-center text-[10px] font-medium text-muted-foreground font-mono">
            {`${dateRangeLabel} (${board.period.label})`}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {summary.map((item) => {
          const isNetPositive = item.totalNet !== null && item.totalNet > 0;
          const isNetNegative = item.totalNet !== null && item.totalNet < 0;
          const netSign = isNetPositive ? "+" : "";
          
          let netColorClass = "text-foreground";
          if (isNetPositive) {
            netColorClass = "text-up font-semibold"; // Custom theme color
          } else if (isNetNegative) {
            netColorClass = "text-down font-semibold"; // Custom theme color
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
              className="rounded-lg border border-border/60 bg-muted/10 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-[2px]"
                    style={{ backgroundColor: indicatorColor }}
                  />
                  <span className="text-xs font-semibold text-foreground/90">
                    {item.label}
                  </span>
                </div>
                {item.totalTraded !== null && (
                  <span className="text-[9px] text-muted-foreground/60 font-mono">
                    {`거래 ${Math.round(item.totalTraded).toLocaleString("ko-KR")}억`}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[10px] text-muted-foreground">누적 순매수</span>
                  <div className={`text-sm tabular-nums ${netColorClass}`}>
                    {item.totalNet !== null
                      ? `${netSign}${Math.round(item.totalNet).toLocaleString("ko-KR")}억`
                      : "-"}
                  </div>
                </div>

                {item.totalBuy !== null && item.totalSell !== null && (
                  <div className="space-y-1.5 pt-2 border-t border-border/30">
                    <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground/80">
                      <span>
                        {`매수 ${Math.round(item.totalBuy).toLocaleString("ko-KR")}억`}
                      </span>
                      <span>
                        {`매도 ${Math.round(item.totalSell).toLocaleString("ko-KR")}억`}
                      </span>
                    </div>
                    {/* Micro-slim 3px dual progress bar with soft opacity in light mode, solid opacity in dark mode */}
                    <div className="relative h-[3px] w-full bg-muted/40 rounded-full overflow-hidden flex">
                      <div 
                        className="h-full bg-up/45 dark:bg-up transition-all duration-300"
                        style={{ width: `${item.buyRatio}%` }}
                        title={`매수 비중: ${item.buyRatio.toFixed(1)}%`}
                      />
                      <div 
                        className="h-full bg-down/45 dark:bg-down transition-all duration-300 flex-1"
                        title={`매도 비중: ${(100 - item.buyRatio).toFixed(1)}%`}
                      />
                    </div>
                    
                    <div className="flex justify-between text-[8px] text-muted-foreground/50 font-mono px-0.5">
                      <span>{`${item.buyRatio.toFixed(0)}%`}</span>
                      <span>{`${(100 - item.buyRatio).toFixed(0)}%`}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
