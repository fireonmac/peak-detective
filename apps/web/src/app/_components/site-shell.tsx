import { cn } from "@/lib/utils.ts";
import { formatKstDateTime, formatKstMonthDay } from "@/lib/format/date.ts";
import {
  getShellAdPlacementConfig,
  googleAdSenseScriptSrc,
  shouldLoadAdSenseScript,
} from "../_lib/advertising.ts";
import { getCachedMarketStripSnapshot, type MarketStripSnapshot } from "../_lib/market-strip.ts";
import { SiteAdPlacement } from "./site-ad-placement.tsx";
import { SiteNavigation } from "./site-navigation.tsx";
import { ThemeModeToggle } from "./theme-mode-toggle.tsx";

export async function SiteShell({ children }: { children: React.ReactNode }) {
  const marketStrip = await getCachedMarketStripSnapshot();
  const adPlacement = getShellAdPlacementConfig();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {adPlacement !== null && shouldLoadAdSenseScript(adPlacement) ? (
        <script
          async
          crossOrigin="anonymous"
          id="google-adsense-loader"
          src={googleAdSenseScriptSrc(adPlacement.client)}
        />
      ) : null}
      <ProductHeader marketStrip={marketStrip} />

      <SiteContainer className="flex-1 py-5">
        <div className="space-y-3">
          <SiteAdPlacement config={adPlacement} />
          {children}
        </div>
      </SiteContainer>

      <ProductFooter />
    </div>
  );
}

export function ProductHeader({ marketStrip }: { marketStrip: MarketStripSnapshot }) {
  return (
    <header className="border-b border-border bg-background text-foreground">
      <div className="border-b border-border bg-muted/30">
        <SiteContainer className="flex min-h-8 items-center gap-3 overflow-x-auto text-[11px] font-medium">
          <span className="shrink-0 text-muted-foreground">시장</span>
          <div className="flex min-w-max items-center gap-3" aria-label="시장 체온계">
            {marketStrip.items.map((item) => (
              <span
                key={item.id}
                className="inline-flex shrink-0 items-center gap-1"
                title={marketStripTitle(item.observedAt, item.sourceLabel, item.message)}
              >
                <span className="text-muted-foreground">{item.label}</span>
                <span className="tabular-nums text-foreground">{item.formattedValue}</span>
                {item.changePercent !== null ? (
                  <span className={cn("tabular-nums", changeClassName(item.changePercent))}>
                    {item.formattedChangePercent}
                  </span>
                ) : null}
              </span>
            ))}
            <MarketStripStatusText marketStrip={marketStrip} />
          </div>
        </SiteContainer>
      </div>

      <SiteContainer className="flex min-h-12 items-center gap-7">
        <p className="shrink-0 text-xl font-black leading-none tracking-tight text-foreground">고점탐정</p>
        <SiteNavigation />
        <ThemeModeToggle />
      </SiteContainer>
    </header>
  );
}

function MarketStripStatusText({ marketStrip }: { marketStrip: MarketStripSnapshot }) {
  const message = marketStrip.items.find((item) => item.message !== null)?.message;
  const hasValue = marketStrip.items.some((item) => item.value !== null);

  if (message !== undefined && message !== null) {
    return (
      <span className="max-w-72 shrink-0 truncate text-muted-foreground" title={message}>
        {message}
      </span>
    );
  }

  if (!hasValue) {
    return <span className="shrink-0 text-muted-foreground">시장 지표 값 없음</span>;
  }

  return (
    <span className="shrink-0 text-muted-foreground">
      {formatKstDateTime(marketStrip.receivedAt)} 수신
    </span>
  );
}

function marketStripTitle(observedAt: Date | null, sourceLabel: string, message: string | null): string {
  const observedLabel = observedAt === null ? "기준 시각 없음" : `${formatKstMonthDay(observedAt)} 기준`;
  return message === null ? `${sourceLabel} · ${observedLabel}` : `${sourceLabel} · ${observedLabel} · ${message}`;
}

function changeClassName(value: number | null): string {
  if (value === null) {
    return "text-muted-foreground";
  }

  return value > 0 ? "text-foreground" : "text-muted-foreground";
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
