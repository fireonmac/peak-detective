import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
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
        <Table className="min-w-[620px] table-fixed text-xs">
          <TableHeader className="bg-muted/20">
            <TableRow className="border-border/50 hover:bg-transparent">
              <TableHead className="h-9 w-[23%] px-3 text-[10px] font-semibold">
                주체
              </TableHead>
              <TableHead className="h-9 w-[20%] px-3 text-right text-[10px] font-semibold">
                순매수
              </TableHead>
              <TableHead className="h-9 w-[19%] px-3 text-right text-[10px] font-semibold">
                매수
              </TableHead>
              <TableHead className="h-9 w-[19%] px-3 text-right text-[10px] font-semibold">
                매도
              </TableHead>
              <TableHead className="h-9 w-[19%] px-3 text-right text-[10px] font-semibold">
                거래대금
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.map((item) => (
              <TableRow className="border-border/40 hover:bg-transparent" key={item.key}>
                <TableCell className="px-3 py-2.5">
                  <InvestorLabel itemKey={item.key} label={item.label} />
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right">
                  <NetSummaryAmount value={item.totalNet} />
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right">
                  <SummaryAmount value={formatEokKrw(item.totalBuy)} />
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right">
                  <SummaryAmount value={formatEokKrw(item.totalSell)} />
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right">
                  <SummaryAmount value={formatEokKrw(item.totalTraded)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function InvestorLabel({ itemKey, label }: { itemKey: string; label: string }) {
  const indicatorColor =
    itemKey === "individual"
      ? "var(--chart-individual)"
      : itemKey === "foreign"
      ? "var(--chart-foreign)"
      : itemKey === "institution_total"
      ? "var(--chart-institution)"
      : "var(--chart-pension)";

  return (
    <span className="flex items-center gap-1.5">
      <span
        className="h-2 w-2 rounded-[2px] opacity-80"
        style={{ backgroundColor: indicatorColor }}
      />
      <span className="font-semibold text-foreground/90">{label}</span>
    </span>
  );
}

function NetSummaryAmount({ value }: { value: number | null }) {
  const sign = value === null || value === 0 ? "" : value > 0 ? "+" : "-";
  const amount = value === null ? "-" : `${Math.abs(Math.round(value)).toLocaleString("ko-KR")}억`;
  const accessibleValue = `순매수 ${sign}${amount}`;

  return (
    <span
      aria-label={accessibleValue}
      className="font-mono text-xs font-semibold tabular-nums text-foreground"
    >
      {`${sign}${amount}`}
    </span>
  );
}

function SummaryAmount({
  className = "text-foreground/85",
  value,
}: {
  className?: string;
  value: string;
}) {
  return (
    <span className={`font-mono text-xs font-semibold tabular-nums ${className}`}>
      {value}
    </span>
  );
}

function formatEokKrw(value: number | null): string {
  if (value === null) {
    return "-";
  }

  return `${Math.round(value).toLocaleString("ko-KR")}억`;
}
