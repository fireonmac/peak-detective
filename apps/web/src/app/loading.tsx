import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageShell } from "./page-shell.tsx";

export default function Loading() {
  return (
    <PageShell brandName="고점탐정" summary="기준선 확인 중 · 첫 단서 확인 중" title="오늘의 수사 현황">
      <section aria-labelledby="market-baselines-loading-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="market-baselines-loading-title" className="text-base font-semibold">
            주요 시장 기준선
          </h2>
          <Skeleton className="h-4 w-28 rounded" />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, index) => (
            <Card className="min-h-36 rounded-lg border border-border py-0 ring-0" key={index} role="article">
              <CardContent className="flex h-full flex-col gap-4 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-24 rounded" />
                    <Skeleton className="h-7 w-20 rounded" />
                  </div>
                  <Skeleton className="h-5 w-10 rounded-2xl" />
                </div>
                <div className="mt-auto flex flex-col gap-2">
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-10 w-full rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="insider-trade-radar-loading-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="insider-trade-radar-loading-title" className="text-base font-semibold">
            첫 과열 단서
          </h2>
          <Skeleton className="h-4 w-24 rounded" />
        </div>

        <Card className="rounded-lg border border-border py-0 ring-0" role="article">
          <CardContent className="p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 max-w-2xl flex-1 flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-48 rounded" />
                  <Skeleton className="h-5 w-12 rounded-2xl" />
                </div>
                <Skeleton className="h-4 w-full max-w-md rounded" />
                <Skeleton className="h-4 w-full max-w-lg rounded" />
                <Skeleton className="h-3 w-64 rounded" />
              </div>

              <div className="grid w-full min-w-0 grid-cols-3 gap-2 lg:w-auto lg:min-w-72">
                <Skeleton className="h-14 rounded" />
                <Skeleton className="h-14 rounded" />
                <Skeleton className="h-14 rounded" />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </PageShell>
  );
}
