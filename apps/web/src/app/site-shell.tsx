import Link from "next/link";

export function AdSensePlaceholder() {
  return (
    <div
      aria-label="광고 영역"
      className="rounded-lg border border-border bg-muted/30 px-4 py-4 sm:px-5"
    >
      <div className="flex min-h-[90px] items-center justify-center rounded-md border border-dashed border-muted-foreground/40 bg-background px-4 text-xs font-semibold text-muted-foreground">
        AdSense 광고 영역 -- 728 x 90
      </div>
    </div>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ProductHeader />

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <div className="space-y-3">
          <AdSensePlaceholder />
          {children}
        </div>
      </div>

      <ProductFooter />
    </div>
  );
}

export function ProductHeader() {
  return (
    <header className="border-b border-border bg-background text-foreground">
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto flex min-h-8 w-full max-w-6xl items-center overflow-hidden px-4 text-[11px] font-medium sm:px-6 lg:px-8">
          <span className="shrink-0 text-muted-foreground">환율</span>
          <span className="ml-1.5 shrink-0 tabular-nums text-foreground">USD/KRW --</span>
          <span className="ml-1 shrink-0 tabular-nums text-muted-foreground">0.00%</span>
        </div>
      </div>

      <div className="mx-auto flex min-h-12 w-full max-w-6xl items-center gap-7 px-4 sm:px-6 lg:px-8">
        <p className="shrink-0 text-xl font-black leading-none tracking-tight text-foreground">고점탐정</p>
        <nav aria-label="사이트 내비게이션" className="flex min-w-0 items-center gap-5 text-sm font-semibold">
          <Link
            aria-current="page"
            className="relative flex h-12 items-center text-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-foreground"
            href="/"
          >
            내부자 매수·매도
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function ProductFooter() {
  return (
    <footer aria-label="사이트 푸터" className="border-t border-border bg-background text-muted-foreground">
      <div className="mx-auto flex min-h-12 w-full max-w-6xl items-center justify-between gap-4 px-4 text-[11px] font-medium sm:px-6 lg:px-8">
        <span className="shrink-0 text-foreground">고점탐정</span>
        <div className="flex min-w-0 items-center gap-4 overflow-hidden">
          <span className="shrink-0">서비스 정보 --</span>
          <span className="shrink-0">문의 --</span>
        </div>
      </div>
    </footer>
  );
}
