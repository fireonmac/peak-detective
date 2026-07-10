import type { DartElestockIssuer } from "./dart-elestock-source.ts";
import type { InsiderTradeRadarIssuer } from "./radar-service.ts";

export type InsiderTradeBoardThemeId =
  | "k-semiconductors"
  | "semiconductors"
  | "ai-platforms"
  | "energy";

export type InsiderTradeBoardSource = "dart" | "sec";

export type InsiderTradeBoardIssuer = InsiderTradeRadarIssuer & {
  dartCorpCode?: string;
  listingMarket: "KOSPI" | "KOSDAQ" | "NASDAQ" | "NYSE";
  market: "KR" | "US";
};

export type InsiderTradeBoardTheme = {
  id: InsiderTradeBoardThemeId;
  label: string;
  source: InsiderTradeBoardSource;
  issuers: readonly InsiderTradeBoardIssuer[];
};

export const insiderTradeBoardThemes: readonly InsiderTradeBoardTheme[] = [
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

export const insiderTradeSecIssuers = uniqueIssuersByCik(
  insiderTradeBoardThemes
    .filter((theme) => theme.source === "sec")
    .flatMap((theme) => theme.issuers),
);

export const insiderTradeDartIssuers = insiderTradeBoardThemes
  .filter((theme) => theme.source === "dart")
  .flatMap((theme) => theme.issuers.map(toDartIssuer));

export function toDartIssuer(issuer: InsiderTradeBoardIssuer): DartElestockIssuer {
  if (issuer.dartCorpCode === undefined) {
    throw new Error(`Missing OpenDART corp code for ${issuer.symbol}`);
  }

  return {
    corpCode: issuer.dartCorpCode,
    displayName: issuer.displayName,
    stockCode: issuer.symbol,
  };
}

function uniqueIssuersByCik(
  issuers: readonly InsiderTradeBoardIssuer[],
): InsiderTradeRadarIssuer[] {
  const issuersByCik = new Map<string, InsiderTradeRadarIssuer>();

  for (const issuer of issuers) {
    issuersByCik.set(issuer.issuerCik, {
      displayName: issuer.displayName,
      issuerCik: issuer.issuerCik,
      symbol: issuer.symbol,
    });
  }

  return Array.from(issuersByCik.values());
}
