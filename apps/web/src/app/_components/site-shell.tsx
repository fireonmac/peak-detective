import { cn } from "@/lib/utils.ts";
import { SiteNavigation } from "./site-navigation.tsx";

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

      <SiteContainer className="flex-1 py-5">
        <div className="space-y-3">
          <AdSensePlaceholder />
          {children}
        </div>
      </SiteContainer>

      <ProductFooter />
    </div>
  );
}

export function ProductHeader() {
  return (
    <header className="border-b border-border bg-background text-foreground">
      <div className="border-b border-border bg-muted/30">
        <SiteContainer className="flex min-h-8 items-center overflow-hidden text-[11px] font-medium">
          <span className="shrink-0 text-muted-foreground">환율</span>
          <span className="ml-1.5 shrink-0 tabular-nums text-foreground">USD/KRW --</span>
          <span className="ml-1 shrink-0 tabular-nums text-muted-foreground">0.00%</span>
        </SiteContainer>
      </div>

      <SiteContainer className="flex min-h-12 items-center gap-7">
        <p className="shrink-0 text-xl font-black leading-none tracking-tight text-foreground">고점탐정</p>
        <SiteNavigation />
      </SiteContainer>
    </header>
  );
}

export function ProductFooter() {
  return (
    <footer aria-label="사이트 푸터" className="border-t border-border bg-background text-muted-foreground">
      <SiteContainer className="flex min-h-12 items-center justify-between gap-4 text-[11px] font-medium">
        <span className="shrink-0 text-foreground">고점탐정</span>
        <div className="flex min-w-0 items-center gap-4 overflow-hidden">
          <span className="shrink-0">서비스 정보 --</span>
          <span className="shrink-0">문의 --</span>
        </div>
      </SiteContainer>
    </footer>
  );
}

function SiteContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8", className)}>
      {children}
    </div>
  );
}
