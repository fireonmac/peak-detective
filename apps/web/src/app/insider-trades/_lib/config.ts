import {
  insiderTradeBoardThemes,
  toDartIssuer,
  type InsiderTradeBoardIssuer,
  type InsiderTradeBoardSource,
  type InsiderTradeBoardTheme,
  type InsiderTradeBoardThemeId,
} from "@peak-detective/insider-trades";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export type ThemeId = InsiderTradeBoardThemeId;

export type BoardSource = InsiderTradeBoardSource;

export type BoardIssuer = InsiderTradeBoardIssuer;

export type ThemeTab = InsiderTradeBoardTheme;

export type BoardSelection = {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
  boardTheme: ThemeTab;
};

export const defaultThemeId = "k-semiconductors";

export const themeTabs: readonly ThemeTab[] = insiderTradeBoardThemes;

export async function selectedBoard(searchParams: SearchParams | undefined): Promise<BoardSelection> {
  const params = await searchParams;
  const themeParam = firstSearchParam(params?.theme);
  const tickerParam = firstSearchParam(params?.ticker)?.toUpperCase();
  const activeTheme = themeTabs.find((theme) => theme.id === themeParam) ?? themeTabs[0];
  const activeIssuer =
    activeTheme.issuers.find((issuer) => issuer.symbol.toUpperCase() === tickerParam) ??
    activeTheme.issuers[0];

  return {
    activeIssuer,
    activeTheme,
    boardTheme: {
      ...activeTheme,
      issuers: [activeIssuer],
    },
  };
}

export function themeHref(theme: ThemeTab): string {
  return issuerHref(theme, theme.issuers[0]);
}

export function issuerHref(theme: ThemeTab, issuer: BoardIssuer): string {
  const params = new URLSearchParams();
  if (theme.id !== defaultThemeId) {
    params.set("theme", theme.id);
  }
  params.set("ticker", issuer.symbol);

  return `/insider-trades?${params.toString()}`;
}

export function issuerListingMarket(symbol: string): BoardIssuer["listingMarket"] | null {
  const normalizedSymbol = symbol.toUpperCase();

  for (const theme of themeTabs) {
    const issuer = theme.issuers.find(
      (candidate) => candidate.symbol.toUpperCase() === normalizedSymbol,
    );

    if (issuer !== undefined) {
      return issuer.listingMarket;
    }
  }

  return null;
}

export function homeRedirectHref(
  params: Record<string, string | string[] | undefined> | undefined,
): string {
  const targetParams = new URLSearchParams();
  const themeParam = firstSearchParam(params?.theme);
  const tickerParam = firstSearchParam(params?.ticker);

  if (themeParam !== undefined) {
    targetParams.set("theme", themeParam);
  }

  if (tickerParam !== undefined) {
    targetParams.set("ticker", tickerParam);
  }

  const query = targetParams.toString();
  return query === "" ? "/insider-trades" : `/insider-trades?${query}`;
}

export { toDartIssuer };

function firstSearchParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
