import { PageShell } from "./page-shell.tsx";

export default function Loading() {
  return (
    <PageShell
      brandName="고점탐정"
      summary="지수가 밀린 날, 빚투·미수·반대매매가 같이 움직였는지 봅니다"
      title="KOSPI 빚투 매물 지도"
    >
      <section aria-labelledby="margin-map-loading-title" className="flex flex-col gap-4">
        <div>
          <h2 id="margin-map-loading-title" className="text-xl font-semibold">
            KOSPI 빚투 매물 지도
          </h2>
          <Skeleton className="mt-2 h-4 w-80 max-w-full rounded" />
        </div>
        <Skeleton className="h-[420px] rounded-lg" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </div>
      </section>
    </PageShell>
  );
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-2xl bg-muted ${className}`} data-slot="skeleton" />;
}
