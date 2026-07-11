"use client";

import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { useState } from "react";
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
      <div className="space-y-2">
        <HormuzMap vessels={snapshot.vessels} />
        <p className="px-1 text-xs font-medium text-muted-foreground">
          마지막 업데이트 {formatLastUpdated(snapshot.observedAt, snapshot.receivedAt)}
        </p>
      </div>
      <ObservationRail snapshot={snapshot} />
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
  const medianSpeedKmh = knotsToKmh(snapshot.summary.medianSpeedKnots);
  const speedDeltaPercent = medianSpeedKmh === null
    ? null
    : ((medianSpeedKmh - HORMUZ_SPEED_BASELINE_KMH.transit) / HORMUZ_SPEED_BASELINE_KMH.transit) * 100;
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
    { label: "정체 후보", value: String(stoppedCount) },
  ];

  return (
    <aside className="rounded-lg bg-card px-5 py-6 text-card-foreground">
      <dl className="flex w-full flex-col">
        <div>
          <dt className="text-[13px] font-medium leading-5 text-muted-foreground">중간 속도</dt>
          <dd className="mt-2 text-[34px] font-semibold leading-none tabular-nums text-foreground">
            {formatKmh(medianSpeedKmh)}
          </dd>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
              <span>통과 기준</span>
              <SpeedBaselineHelp />
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
              {HORMUZ_SPEED_BASELINE_KMH.transit} km/h
            </p>
          </div>
          <p className={speedDeltaPercent === null || speedDeltaPercent >= 0
            ? "text-sm font-semibold text-foreground"
            : "text-sm font-semibold text-destructive"}
          >
            {formatSpeedDelta(speedDeltaPercent)}
          </p>
        </div>

        <div className="mt-8 space-y-4">
          {secondaryItems.map(({ label, value }) => (
            <div className="flex items-baseline justify-between gap-3" key={label}>
              <dt className="text-[13px] font-medium leading-5 text-muted-foreground">{label}</dt>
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
    <span className="group relative inline-flex">
      <button
        aria-label="속도 기준 보기"
        className="inline-grid size-5 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        type="button"
      >
        <Info aria-hidden className="size-3.5" />
      </button>
      <span className="pointer-events-none absolute left-6 top-1/2 z-[1100] hidden w-48 -translate-y-1/2 rounded-md bg-popover px-3 py-2 text-xs font-medium leading-5 text-popover-foreground shadow-md group-focus-within:block group-hover:block">
        정체 후보 {HORMUZ_SPEED_BASELINE_KMH.stopped} km/h 미만
        <br />
        저속 {HORMUZ_SPEED_BASELINE_KMH.slow} km/h 미만
        <br />
        원활 {HORMUZ_SPEED_BASELINE_KMH.smooth} km/h 이상
      </span>
    </span>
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

function formatKmh(speedKmh: number | null): string {
  if (speedKmh === null) {
    return "-";
  }

  return `${speedKmh.toFixed(1)} km/h`;
}

function formatSpeedDelta(deltaPercent: number | null): string {
  if (deltaPercent === null) {
    return "기준 대비 없음";
  }

  const rounded = Math.round(deltaPercent);

  if (rounded === 0) {
    return "기준과 같음";
  }

  return `기준보다 ${rounded > 0 ? "+" : ""}${rounded}%`;
}
