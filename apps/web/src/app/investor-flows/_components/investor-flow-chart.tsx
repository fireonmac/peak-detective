"use client";

import { useEffect, useState } from "react";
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

export function InvestorFlowChart({ board }: { board: InvestorFlowBoard }) {
  // Read and sync colors directly from CSS variables to enforce SSoT
  const [colors, setColors] = useState({
    individual: "#475569",
    foreign: "#2563eb",
    institution_total: "#16a34a",
    pension: "#dc2626",
  });

  useEffect(() => {
    const getCssVar = (name: string) => {
      if (typeof window !== "undefined") {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      }
      return "";
    };

    const syncColors = () => {
      setColors({
        individual: getCssVar("--chart-individual") || "#475569",
        foreign: getCssVar("--chart-foreign") || "#2563eb",
        institution_total: getCssVar("--chart-institution") || "#16a34a",
        pension: getCssVar("--chart-pension") || "#dc2626",
      });
    };

    // Initial sync on mount
    syncColors();

    // Re-sync dynamically on theme toggles (class changes)
    const observer = new MutationObserver(syncColors);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, []);

  const chartConfig = {
    individual: {
      label: "개인",
      color: colors.individual,
    },
    foreign: {
      label: "외국인",
      color: colors.foreign,
    },
    institution_total: {
      label: "기관",
      color: colors.institution_total,
    },
    pension: {
      label: "연기금등",
      color: colors.pension,
    },
  } satisfies ChartConfig;

  const chartData = board.rows.map((row) => ({
    observedOn: row.observedOn.slice(5),
    individual: row.values.individual.netBuyAmountEokKrw,
    foreign: row.values.foreign.netBuyAmountEokKrw,
    institution_total: row.values.institution_total.netBuyAmountEokKrw,
  }));
  const rowsByLabel = new Map(board.rows.map((row) => [row.observedOn.slice(5), row]));

  return (
    <div className="space-y-4">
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
                chartColors={colors}
                label={label}
                rowsByLabel={rowsByLabel}
              />
            )}
            cursor={{ fill: "var(--muted)" }}
          />
          {board.investors.map((investor) => (
            <Bar
              dataKey={investor.key}
              fill={colors[investor.key as keyof typeof colors]}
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
              style={{ backgroundColor: colors[investor.key as keyof typeof colors] }}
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
  chartColors,
  label,
  rowsByLabel,
}: {
  active?: boolean;
  board: InvestorFlowBoard;
  chartColors: Record<string, string>;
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
    <div className="grid min-w-72 gap-2 rounded-xl bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg ring-1 ring-foreground/5 dark:ring-foreground/10">
      <div className="grid gap-2">
        {board.investors.map((investor) => {
          const value = row.values[investor.key];

          return (
            <div className="grid gap-1" key={investor.key}>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px]"
                    style={{ backgroundColor: chartColors[investor.key] }}
                  />
                  {investor.label}
                </span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatEokKrw(value.netBuyAmountEokKrw)}
                </span>
              </div>
              <div className="flex justify-end gap-3 font-mono tabular-nums text-muted-foreground">
                <span>{`매수 ${formatEokKrw(value.buyAmountEokKrw)}`}</span>
                <span>{`매도 ${formatEokKrw(value.sellAmountEokKrw)}`}</span>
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
