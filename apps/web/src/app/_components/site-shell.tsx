import { cn } from "@/lib/utils.ts";
import { formatKstDateTime, formatKstMonthDay } from "@/lib/format/date.ts";
import {
  getShellAdPlacementConfig,
  googleAdSenseScriptSrc,
  shouldLoadAdSenseScript,
} from "../_lib/advertising.ts";
import { getCachedMarketStripSnapshot, type MarketStripSnapshot } from "../_lib/market-strip.ts";
import { ProductLogo } from "./product-logo.tsx";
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

      <SiteContainer className="flex-1 pb-10 pt-5 sm:pb-12">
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

      <SiteContainer className="flex min-h-12 items-center gap-8 overflow-x-auto">
        <ProductLogo />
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
    <footer aria-label="사이트 푸터" className="border-t border-border bg-foreground text-background/50 dark:bg-background dark:text-foreground/50">
      <SiteContainer className="grid gap-7 py-9 text-[13px] font-medium leading-6 sm:grid-cols-[12rem_1fr] sm:gap-10 sm:py-11">
        <div className="flex items-start sm:border-r sm:border-background/10 sm:pr-8 dark:sm:border-foreground/10">
          <ProductLogo className="h-7 text-background/40 hover:opacity-90 dark:text-foreground/40" />
        </div>
        <div className="max-w-3xl space-y-5">
          <p className="max-w-2xl text-background/50 dark:text-foreground/50">
            고점탐정(peakdetective.com)의 컨텐츠는 사용자의 그 어떠한 투자 판단에 대해서도 책임을 부담하지 않습니다. 모든 판단의 최종 책임은 사용자에게 있으므로 투자 판단에 본 사이트를 참고할 시 유의하시기 바랍니다.
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-background/35 dark:text-foreground/35">
            <span>서비스 정보</span>
            <span aria-hidden="true" className="text-background/20 dark:text-foreground/20">
              |
            </span>
            <span>개인정보처리방침</span>
            <span aria-hidden="true" className="text-background/20 dark:text-foreground/20">
              |
            </span>
            <span>문의</span>
          </p>
          <p className="border-t border-background/10 pt-4 text-xs font-semibold text-background/50 dark:border-foreground/10 dark:text-foreground/50">
            피드백 또는 광고 문의:{" "}
            <a
              className="text-background underline decoration-background/40 underline-offset-4 transition hover:decoration-background dark:text-foreground dark:decoration-foreground/40 dark:hover:decoration-foreground"
              href="https://t.me/peakdetective"
              rel="noreferrer"
              target="_blank"
            >
              t.me/peakdetective
            </a>
          </p>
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
