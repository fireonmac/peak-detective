import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import {
  issuerHref,
  themeHref,
  themeTabs,
  type BoardIssuer,
  type ThemeTab,
} from "../_lib/config.ts";
import { issuerDisplayName } from "../_lib/view-model.ts";

export function BoardControls({
  activeIssuer,
  activeTheme,
}: {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
}) {
  return (
    <div className="space-y-2.5 border-b border-border bg-muted/30 px-4 py-3 sm:px-5">
      <Tabs value={activeTheme.id} className="overflow-visible">
        <TabsList
          aria-label="감시 테마"
          className="h-9 w-fit justify-start gap-5 overflow-visible bg-transparent p-0"
          variant="line"
        >
          {themeTabs.map((theme) => (
            <TabsTrigger
              key={theme.id}
              asChild
              className="h-9 flex-none! shrink-0 rounded-none px-0 text-sm font-semibold text-muted-foreground after:!bottom-0 after:!h-0.5 after:bg-foreground data-[state=active]:text-foreground data-[state=active]:after:opacity-100"
              value={theme.id}
            >
              <a href={themeHref(theme)}>{theme.label}</a>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <ul
          className="flex min-w-0 flex-wrap gap-1.5 py-0.5"
          aria-label={`${activeTheme.label} 감시 대상 기업`}
        >
          {activeTheme.issuers.map((issuer) => {
            const isActive = activeIssuer?.symbol === issuer.symbol;

            return (
              <li key={issuer.symbol}>
                <a
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "inline-flex min-h-7 items-center rounded-md border border-transparent px-2 py-1 text-[11px] font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    isActive
                      ? "bg-muted text-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  ].join(" ")}
                  href={issuerHref(activeTheme, issuer)}
                >
                  <span className="whitespace-nowrap">
                    {issuerDisplayName(issuer.symbol, issuer.displayName)}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
