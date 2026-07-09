"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart.tsx";
import type { InvestorFlowBoard } from "../_lib/data.ts";

const chartConfig = {
  individual: {
    label: "개인",
    color: "#111827",
  },
  foreign: {
    label: "외국인",
    color: "#2563eb",
  },
  institution_total: {
    label: "기관",
    color: "#16a34a",
  },
  pension: {
    label: "연기금등",
    color: "#dc2626",
  },
} satisfies ChartConfig;

export function InvestorFlowChart({ board }: { board: InvestorFlowBoard }) {
  const chartData = board.rows.map((row) => ({
    observedOn: row.observedOn.slice(5),
    individual: row.values.individual.netBuyAmountEokKrw,
    foreign: row.values.foreign.netBuyAmountEokKrw,
    institution_total: row.values.institution_total.netBuyAmountEokKrw,
  }));
  const rowsByLabel = new Map(board.rows.map((row) => [row.observedOn.slice(5), row]));

  return (
    <div className="space-y-3">
      <ChartContainer
        className="h-[320px] w-full aspect-auto"
        config={chartConfig}
        initialDimension={{ width: 760, height: 320 }}
      >
        <BarChart
          barCategoryGap="18%"
          data={chartData}
          margin={{ left: 6, right: 12, top: 12, bottom: 4 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="observedOn"
            minTickGap={20}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `${Number(value).toLocaleString("ko-KR")}억`}
            width={64}
          />
          <ReferenceLine y={0} stroke="var(--border)" strokeDasharray="4 4" />
          <ChartTooltip
            content={({ active, label }) => (
              <InvestorFlowTooltip
                active={active}
                board={board}
                label={label}
                rowsByLabel={rowsByLabel}
              />
            )}
            cursor={{ fill: "var(--muted)" }}
          />
          {board.investors.map((investor) => (
            <Bar
              dataKey={investor.key}
              fill={`var(--color-${investor.key})`}
              key={investor.key}
              maxBarSize={18}
              name={investor.label}
              radius={3}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
        {board.investors.map((investor) => (
          <div className="inline-flex items-center gap-1.5" key={investor.key}>
            <span
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: chartConfig[investor.key]?.color }}
            />
            <span>{investor.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function InvestorFlowTooltip({
  active,
  board,
  label,
  rowsByLabel,
}: {
  active?: boolean;
  board: InvestorFlowBoard;
  label?: string | number;
  rowsByLabel: Map<string, InvestorFlowBoard["rows"][number]>;
}) {
  if (!active || label === undefined) {
    return null;
  }

  const row = rowsByLabel.get(String(label));
  if (row === undefined) {
    return null;
  }

  return (
    <div className="grid min-w-72 gap-3 rounded-xl bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg ring-1 ring-foreground/5 dark:ring-foreground/10">
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold text-foreground">KOSPI {row.observedOn}</span>
        <span className="text-muted-foreground">억원</span>
      </div>
      <div className="grid gap-2">
        {board.investors.map((investor) => {
          const value = row.values[investor.key];

          return (
            <div className="grid gap-1" key={investor.key}>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px]"
                    style={{ backgroundColor: chartConfig[investor.key]?.color }}
                  />
                  {investor.label}
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatEokKrw(value.netBuyAmountEokKrw)}
                </span>
              </div>
              <div className="flex justify-end gap-3 font-mono tabular-nums text-muted-foreground">
                <span>매수 {formatEokKrw(value.buyAmountEokKrw)}</span>
                <span>매도 {formatEokKrw(value.sellAmountEokKrw)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatEokKrw(value: number | null): string {
  if (value === null) {
    return "-";
  }

  return `${value.toLocaleString("ko-KR", { maximumFractionDigits: 0 })}억`;
}
