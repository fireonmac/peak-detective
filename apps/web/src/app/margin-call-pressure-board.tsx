"use client";

import type { MarginSupplyMapDto } from "@peak-detective/market-baselines";
import { type ReactNode, useEffect, useState } from "react";
import {
  Bar,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type LoadState =
  | { status: "loading"; data: null; message: null }
  | { status: "ready"; data: MarginSupplyMapDto; message: null }
  | { status: "failed"; data: null; message: string };

export function MarginCallPressureBoard() {
  const [state, setState] = useState<LoadState>({
    status: "loading",
    data: null,
    message: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/margin-supply-map", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as MarginSupplyMapDto;
        if (!cancelled) {
          setState({ status: "ready", data, message: null });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            status: "failed",
            data: null,
            message: error instanceof Error ? error.message : "데이터를 불러오지 못했습니다.",
          });
        }
      }
    }

    void load();
    const timer = window.setInterval(() => void load(), 10_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (state.status === "loading") {
    return (
      <section aria-labelledby="margin-map-title" className="rounded-lg border border-border bg-card p-5">
        <h2 id="margin-map-title" className="text-base font-semibold">
          KOSPI 빚투 매물 지도
        </h2>
        <div className="mt-5 h-[420px] animate-pulse rounded-md bg-muted" />
      </section>
    );
  }

  if (state.status === "failed") {
    return (
      <section aria-labelledby="margin-map-title" className="rounded-lg border border-border bg-card p-5">
        <h2 id="margin-map-title" className="text-base font-semibold">
          KOSPI 빚투 매물 지도
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">차트 데이터를 불러오지 못했습니다. {state.message}</p>
      </section>
    );
  }

  return <MarginSupplyMap data={state.data} />;
}

function MarginSupplyMap({ data }: { data: MarginSupplyMapDto }) {
  const latest = data.latest;

  return (
    <section aria-labelledby="margin-map-title" className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 id="margin-map-title" className="text-xl font-semibold">
            KOSPI 빚투 매물 지도
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          가격 {data.source.price.providerLabel} · 빚투 {data.source.leverage.providerLabel}
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-xs">
          <LegendItem label="KOSPI 가격" tone="price" value="지수 포인트" />
          <LegendItem label="신용잔고" tone="credit" value="누적 잔고" />
          <LegendItem label="미수금" tone="receivable" value="누적 잔고" />
          <LegendItem label="반대매매" tone="forced" value="당일 발생액" />
        </div>

        <ChartTrack note="지수 포인트" title="KOSPI 가격">
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart data={data.points} margin={{ bottom: 8, left: 0, right: 8, top: 12 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="observedAt"
                minTickGap={28}
                tickFormatter={formatMonthDay}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                domain={["dataMin", "dataMax"]}
                orientation="right"
                tickFormatter={formatIndex}
                tickLine={false}
                yAxisId="price"
              />
              <Tooltip content={<PriceTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.35 }} />
              <Line
                dataKey="indexClose"
                dot={false}
                isAnimationActive={false}
                name="KOSPI"
                stroke="var(--foreground)"
                strokeWidth={2.5}
                type="monotone"
                yAxisId="price"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartTrack>

        <ChartTrack note="누적 잔고 · 조원" title="신용잔고">
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart data={data.points} margin={{ bottom: 8, left: 0, right: 8, top: 12 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="observedAt"
                minTickGap={28}
                tickFormatter={formatMonthDay}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                domain={["dataMin", "dataMax"]}
                orientation="right"
                tickFormatter={formatCompactTrillionKrw}
                tickLine={false}
                yAxisId="debt"
              />
              <Tooltip content={<SupplyMapTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.35 }} />
              <Line
                dataKey="creditBalanceBillionKrw"
                dot={false}
                isAnimationActive={false}
                name="신용잔고"
                stroke="var(--chart-3)"
                strokeWidth={2}
                type="monotone"
                yAxisId="debt"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartTrack>

        <ChartTrack note="누적 잔고 · 억원" title="미수금">
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart data={data.points} margin={{ bottom: 8, left: 0, right: 8, top: 12 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="observedAt"
                minTickGap={28}
                tickFormatter={formatMonthDay}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                domain={["dataMin", "dataMax"]}
                orientation="right"
                tickFormatter={formatCompactEokKrw}
                tickLine={false}
                yAxisId="debt"
              />
              <Tooltip content={<SupplyMapTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.35 }} />
              <Line
                dataKey="receivableBalanceBillionKrw"
                connectNulls
                dot={false}
                isAnimationActive={false}
                name="미수금"
                stroke="var(--chart-2)"
                strokeDasharray="4 4"
                strokeWidth={2}
                type="monotone"
                yAxisId="debt"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartTrack>

        <ChartTrack note="당일 발생액 · 억원" title="반대매매">
          <ResponsiveContainer height="100%" width="100%">
            <ComposedChart data={data.points} margin={{ bottom: 8, left: 0, right: 8, top: 12 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="observedAt"
                minTickGap={28}
                tickFormatter={formatMonthDay}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                orientation="right"
                tickFormatter={formatCompactEokKrw}
                tickLine={false}
                yAxisId="flow"
              />
              <Tooltip content={<SupplyMapTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.35 }} />
              <Bar
                dataKey="forcedSaleAmountBillionKrw"
                fill="var(--destructive)"
                isAnimationActive={false}
                name="반대매매"
                radius={[2, 2, 0, 0]}
                yAxisId="flow"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartTrack>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        <Metric label="KOSPI 가격" value={formatNumber(latest.indexClose)} />
        <Metric label="신용잔고 누적" value={formatTrillionKrw(latest.creditBalanceBillionKrw)} />
        <Metric label="미수금 누적" value={formatNullableBillionKrw(latest.receivableBalanceBillionKrw)} />
        <Metric label="반대매매 당일" value={formatNullableBillionKrw(latest.forcedSaleAmountBillionKrw)} />
      </div>
    </section>
  );
}

function ChartTrack({ children, note, title }: { children: ReactNode; note: string; title: string }) {
  return (
    <div className="mt-4 first:mt-0">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      <div className="h-36 w-full">{children}</div>
    </div>
  );
}

function LegendItem({
  label,
  tone,
  value,
}: {
  label: string;
  tone: "price" | "credit" | "receivable" | "forced";
  value: string;
}) {
  return (
    <div className="flex min-w-fit items-center gap-2">
      <LegendMark tone={tone} />
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">{value}</span>
    </div>
  );
}

function LegendMark({ tone }: { tone: "price" | "credit" | "receivable" | "forced" }) {
  if (tone === "forced") {
    return <span aria-hidden="true" className="h-3 w-2 rounded-sm bg-destructive" />;
  }

  return (
    <span
      aria-hidden="true"
      className={
        tone === "price"
          ? "h-0.5 w-5 rounded-full bg-foreground"
          : tone === "credit"
            ? "h-0.5 w-5 rounded-full bg-chart-3"
            : "h-0 w-5 border-t-2 border-dashed border-chart-2"
      }
    />
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function PriceTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | null }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  const price = payload.find((item) => item.name === "KOSPI");

  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-medium">{label}</p>
      <p className="flex min-w-36 justify-between gap-4">
        <span className="text-muted-foreground">KOSPI 가격</span>
        <span className="font-medium tabular-nums">{formatNumber(price?.value)}</span>
      </p>
    </div>
  );
}

function SupplyMapTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | null }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-medium">{label}</p>
      <div className="grid gap-1">
        {payload.map((item) => (
          <p className="flex min-w-44 justify-between gap-4" key={item.name}>
            <span className="text-muted-foreground">{item.name}</span>
            <span className="font-medium tabular-nums">
              {item.name === "KOSPI"
                ? formatNumber(item.value)
                : formatBillionKrwAsEok(item.value)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function formatMonthDay(value: string) {
  const [, month, day] = value.split("-");
  return `${Number(month)}/${Number(day)}`;
}

function formatIndex(value: number | null | undefined) {
  return formatNumber(value, 0);
}

function formatCompactTrillionKrw(valueBillionKrw: number | null | undefined) {
  if (valueBillionKrw === null || valueBillionKrw === undefined || !Number.isFinite(valueBillionKrw)) {
    return "-";
  }

  return `${formatNumber(valueBillionKrw / 1000, 1)}조`;
}

function formatCompactEokKrw(valueBillionKrw: number | null | undefined) {
  if (valueBillionKrw === null || valueBillionKrw === undefined || !Number.isFinite(valueBillionKrw)) {
    return "-";
  }

  return `${formatNumber(valueBillionKrw * 10, 0)}억`;
}

function formatNumber(value: number | null | undefined, maximumFractionDigits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "-";
  }

  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits,
  }).format(value);
}

function formatTrillionKrw(valueBillionKrw: number | null | undefined) {
  if (valueBillionKrw === null || valueBillionKrw === undefined || !Number.isFinite(valueBillionKrw)) {
    return "-";
  }

  return `${formatNumber(valueBillionKrw / 1000, 1)}조`;
}

function formatNullableBillionKrw(valueBillionKrw: number | null | undefined) {
  if (valueBillionKrw === null || valueBillionKrw === undefined || !Number.isFinite(valueBillionKrw)) {
    return "-";
  }

  if (valueBillionKrw >= 1000) {
    return formatTrillionKrw(valueBillionKrw);
  }

  return formatBillionKrwAsEok(valueBillionKrw);
}

function formatBillionKrwAsEok(valueBillionKrw: number | null | undefined) {
  if (valueBillionKrw === null || valueBillionKrw === undefined || !Number.isFinite(valueBillionKrw)) {
    return "-";
  }

  const valueEokKrw = valueBillionKrw * 10;
  return `${formatNumber(valueEokKrw, 0)}억`;
}
