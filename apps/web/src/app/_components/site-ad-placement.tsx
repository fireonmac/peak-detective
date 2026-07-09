"use client";

import { useEffect, useRef } from "react";
import type { SiteAdPlacementConfig } from "../_lib/advertising.ts";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export function SiteAdPlacement({ config }: { config: SiteAdPlacementConfig | null }) {
  const didRequestAd = useRef(false);

  useEffect(() => {
    if (config === null || didRequestAd.current) {
      return;
    }

    didRequestAd.current = true;

    try {
      window.adsbygoogle = window.adsbygoogle ?? [];
      window.adsbygoogle.push({});
    } catch {
    }
  }, [config]);

  return (
    <div
      aria-label="광고 영역"
      className={
        config === null
          ? "rounded-lg border border-border bg-muted/30 px-4 py-4 sm:px-5"
          : "overflow-hidden rounded-lg border border-border bg-muted/30"
      }
    >
      {config === null ? (
        <div className="flex min-h-[90px] items-center justify-center rounded-md border border-dashed border-muted-foreground/40 bg-background px-4 text-xs font-semibold text-muted-foreground">
          AdSense 광고 영역 -- 728 x 90
        </div>
      ) : (
        <div className="relative min-h-[90px]">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-between gap-4 bg-background px-4 text-xs font-semibold text-muted-foreground">
            <span>AdSense test slot -- Shell Top Banner</span>
            <span className="font-mono">{config.slot}</span>
          </div>
          <ins
            className="adsbygoogle relative z-10 block min-h-[90px] w-full"
            data-ad-client={config.client}
            data-ad-format={config.format}
            data-ad-slot={config.slot}
            data-full-width-responsive={config.fullWidthResponsive ? "true" : "false"}
            style={{ display: "block" }}
          />
        </div>
      )}
    </div>
  );
}
