import type {
  DartElestockIssuer,
  InsiderTradeRadarIssuer,
} from "@peak-detective/insider-trades";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export type ThemeId = "k-semiconductors" | "semiconductors" | "ai-platforms" | "energy";

export type BoardSource = "dart" | "sec";

export type BoardIssuer = InsiderTradeRadarIssuer & {
  dartCorpCode?: string;
  listingMarket: "KOSPI" | "KOSDAQ" | "NASDAQ" | "NYSE";
  market: "KR" | "US";
};

export type ThemeTab = {
  id: ThemeId;
  label: string;
  source: BoardSource;
  issuers: readonly BoardIssuer[];
};

export type BoardSelection = {
  activeIssuer: BoardIssuer | null;
  activeTheme: ThemeTab;
  boardTheme: ThemeTab;
};

export const defaultThemeId = "k-semiconductors";

export const themeTabs: readonly ThemeTab[] = [
  {
    id: "k-semiconductors",
    label: "한국 반도체",
    source: "dart",
    issuers: [
      {
        dartCorpCode: "00126380",
        displayName: "삼성전자",
        issuerCik: "00126380",
        listingMarket: "KOSPI",
        market: "KR",
        symbol: "005930",
      },
      {
        dartCorpCode: "00164779",
        displayName: "SK하이닉스",
        issuerCik: "00164779",
        listingMarket: "KOSPI",
        market: "KR",
        symbol: "000660",
      },
    ],
  },
  {
    id: "semiconductors",
    label: "미국 반도체",
    source: "sec",
    issuers: [
      {
        issuerCik: "0001045810",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "NVDA",
        displayName: "NVIDIA",
      },
      {
        issuerCik: "0000002488",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "AMD",
        displayName: "AMD",
      },
      {
        issuerCik: "0001730168",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "AVGO",
        displayName: "Broadcom",
      },
      {
        issuerCik: "0000723125",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "MU",
        displayName: "Micron",
      },
      {
        issuerCik: "0000050863",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "INTC",
        displayName: "Intel",
      },
    ],
  },
  {
    id: "ai-platforms",
    label: "AI 플랫폼",
    source: "sec",
    issuers: [
      {
        issuerCik: "0000789019",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "MSFT",
        displayName: "Microsoft",
      },
      {
        issuerCik: "0001652044",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "GOOGL",
        displayName: "Alphabet",
      },
      {
        issuerCik: "0001326801",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "META",
        displayName: "Meta Platforms",
      },
      {
        issuerCik: "0001018724",
        listingMarket: "NASDAQ",
        market: "US",
        symbol: "AMZN",
        displayName: "Amazon",
      },
    ],
  },
  {
    id: "energy",
    label: "정유/에너지",
    source: "sec",
    issuers: [
      {
        issuerCik: "0000034088",
        listingMarket: "NYSE",
        market: "US",
        symbol: "XOM",
        displayName: "Exxon Mobil",
      },
      {
        issuerCik: "0000093410",
        listingMarket: "NYSE",
        market: "US",
        symbol: "CVX",
        displayName: "Chevron",
      },
      {
        issuerCik: "0001163165",
        listingMarket: "NYSE",
        market: "US",
        symbol: "COP",
        displayName: "ConocoPhillips",
      },
      {
        issuerCik: "0000797468",
        listingMarket: "NYSE",
        market: "US",
        symbol: "OXY",
        displayName: "Occidental Petroleum",
      },
      {
        issuerCik: "0001035002",
        listingMarket: "NYSE",
        market: "US",
        symbol: "VLO",
        displayName: "Valero Energy",
      },
    ],
  },
];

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

export function toDartIssuer(issuer: BoardIssuer): DartElestockIssuer {
  if (issuer.dartCorpCode === undefined) {
    throw new Error(`Missing OpenDART corp code for ${issuer.symbol}`);
  }

  return {
    corpCode: issuer.dartCorpCode,
    displayName: issuer.displayName,
    stockCode: issuer.symbol,
  };
}

function firstSearchParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
