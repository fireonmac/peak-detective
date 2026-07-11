"use client";

import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { formatKstDateTime } from "@/lib/format/date.ts";
import type { HormuzLiveSnapshot } from "../_lib/data.ts";

const HormuzMap = dynamic(
  () => import("./hormuz-map.tsx").then((module) => module.HormuzMap),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[420px] place-items-center rounded-lg border border-border bg-muted/40 text-sm font-medium text-muted-foreground">
        지도 불러오는 중
      </div>
    ),
  },
);

const HORMUZ_SPEED_BASELINE_KMH = {
  stopped: 1,
  slow: 4,
  transit: 9,
  smooth: 15,
} as const;

export function HormuzLiveBoard({ initialSnapshot }: { initialSnapshot: HormuzLiveSnapshot }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <HormuzLiveBoardContent initialSnapshot={initialSnapshot} />
    </QueryClientProvider>
  );
}

function HormuzLiveBoardContent({ initialSnapshot }: { initialSnapshot: HormuzLiveSnapshot }) {
  const snapshotQuery = useQuery({
    queryKey: ["hormuz-live", "snapshot"],
    queryFn: fetchHormuzLiveSnapshot,
    initialData: initialSnapshot,
    refetchInterval: 90_000,
    refetchIntervalInBackground: false,
    retry: 1,
    staleTime: 90_000,
  });
  const snapshot = snapshotQuery.data;

  return (
    <section className="grid items-start gap-4 rounded-lg bg-muted/35 p-3 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <div>
        <HormuzMap vessels={snapshot.vessels} />
      </div>
      <div className="space-y-2">
        <ObservationRail snapshot={snapshot} />
        <p className="px-1 text-xs font-medium text-muted-foreground/55">
          마지막 업데이트 {formatLastUpdated(snapshot.observedAt, snapshot.receivedAt)}
        </p>
      </div>
    </section>
  );
}

async function fetchHormuzLiveSnapshot(): Promise<HormuzLiveSnapshot> {
  const response = await fetch("/api/hormuz-live/snapshot", {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Hormuz snapshot: ${response.status}`);
  }

  return response.json() as Promise<HormuzLiveSnapshot>;
}

function ObservationRail({ snapshot }: { snapshot: HormuzLiveSnapshot }) {
  const averageSpeedKmh = knotsToKmh(snapshot.summary.averageSpeedKnots);
  const speedDeltaPercent = averageSpeedKmh === null
    ? null
    : ((averageSpeedKmh - HORMUZ_SPEED_BASELINE_KMH.transit) / HORMUZ_SPEED_BASELINE_KMH.transit) * 100;
  const transitCount = snapshot.vessels.filter((vessel) => {
    const speedKmh = knotsToKmh(vessel.speedKnots);
    return speedKmh !== null && speedKmh >= HORMUZ_SPEED_BASELINE_KMH.transit;
  }).length;
  const slowCount = snapshot.vessels.filter((vessel) => {
    const speedKmh = knotsToKmh(vessel.speedKnots);
    return speedKmh !== null && speedKmh < HORMUZ_SPEED_BASELINE_KMH.slow;
  }).length;
  const stoppedCount = snapshot.vessels.filter((vessel) => {
    const speedKmh = knotsToKmh(vessel.speedKnots);
    return speedKmh !== null && speedKmh < HORMUZ_SPEED_BASELINE_KMH.stopped;
  }).length;

  const secondaryItems = [
    { label: "관측 선박", value: String(snapshot.summary.vesselCount) },
    { label: "기준 충족", value: String(transitCount) },
    { label: "저속 선박", value: String(slowCount) },
    { label: "정체 선박", value: String(stoppedCount) },
  ];

  return (
    <aside className="rounded-lg bg-card px-5 py-6 text-card-foreground">
      <dl className="flex w-full flex-col">
        <div>
          <dt className="text-sm font-medium leading-5 text-muted-foreground">평균 속도</dt>
          <dd className="mt-1 flex items-end gap-1.5 tabular-nums text-foreground">
            <span className="text-4xl font-semibold leading-none">{formatKmhValue(averageSpeedKmh)}</span>
            <span className="pb-1 text-sm font-semibold leading-none text-muted-foreground">km/h</span>
          </dd>
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <span>통과 기준</span>
              <SpeedBaselineHelp />
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {HORMUZ_SPEED_BASELINE_KMH.transit} km/h
            </p>
          </div>
          <p className={speedDeltaClassName(speedDeltaPercent)}
          >
            {formatSpeedDelta(speedDeltaPercent)}
          </p>
        </div>

        <div className="mt-8 space-y-4">
          {secondaryItems.map(({ label, value }) => (
            <div className="flex items-baseline justify-between gap-3" key={label}>
              <dt className="text-sm font-medium leading-5 text-muted-foreground">{label}</dt>
              <dd className="text-base font-semibold leading-none tabular-nums text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </div>
      </dl>
    </aside>
  );
}

function SpeedBaselineHelp() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="속도 기준 보기"
          className="inline-grid size-5 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted data-[state=open]:text-foreground"
          type="button"
        >
          <Info aria-hidden className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="grid w-52 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-md px-3 py-2 text-xs font-medium leading-5"
        side="right"
        sideOffset={6}
      >
        <span className="text-muted-foreground">정체 선박</span>
        <span className="font-semibold text-foreground">{HORMUZ_SPEED_BASELINE_KMH.stopped} km/h 미만</span>
        <span className="text-muted-foreground">저속</span>
        <span className="font-semibold text-foreground">{HORMUZ_SPEED_BASELINE_KMH.slow} km/h 미만</span>
        <span className="text-muted-foreground">원활</span>
        <span className="font-semibold text-foreground">{HORMUZ_SPEED_BASELINE_KMH.smooth} km/h 이상</span>
      </PopoverContent>
    </Popover>
  );
}

function formatLastUpdated(observedAt: string | null, receivedAt: string): string {
  return formatKstDateTime(new Date(observedAt ?? receivedAt));
}

function knotsToKmh(speedKnots: number | null): number | null {
  if (speedKnots === null) {
    return null;
  }

  return speedKnots * 1.852;
}

function formatKmhValue(speedKmh: number | null): string {
  if (speedKmh === null) {
    return "-";
  }

  return speedKmh.toFixed(1);
}

function speedDeltaClassName(deltaPercent: number | null): string {
  if (deltaPercent === null) {
    return "text-sm font-semibold text-muted-foreground";
  }

  if (deltaPercent > 0) {
    return "text-sm font-semibold text-up";
  }

  if (deltaPercent < 0) {
    return "text-sm font-semibold text-down";
  }

  return "text-sm font-semibold text-foreground";
}

function formatSpeedDelta(deltaPercent: number | null): string {
  if (deltaPercent === null) {
    return "기준 대비 없음";
  }

  const rounded = Math.round(deltaPercent);

  if (rounded === 0) {
    return "기준과 같음";
  }

  return `기준보다 ${rounded > 0 ? "+" : ""}${rounded}% ${rounded > 0 ? "빠름" : "느림"}`;
}
