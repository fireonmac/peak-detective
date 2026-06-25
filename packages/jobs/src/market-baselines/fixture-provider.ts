import {
  type MarketBaselineAdapterResult,
  type ProviderSymbolMapping,
  normalizeTwelveDataQuote,
} from "@peak-detective/market-baselines";

export interface MarketBaselineProviderClient {
  fetchQuote(mapping: ProviderSymbolMapping, receivedAt: Date): Promise<MarketBaselineAdapterResult>;
}

export class FixtureMarketBaselineProviderClient implements MarketBaselineProviderClient {
  constructor(
    private readonly fixtures: Partial<Record<ProviderSymbolMapping["baselineId"], unknown>> =
      defaultTwelveDataQuoteFixtures,
    private readonly staleAfterMs = 90 * 60 * 1000,
  ) {}

  async fetchQuote(mapping: ProviderSymbolMapping, receivedAt: Date): Promise<MarketBaselineAdapterResult> {
    return normalizeTwelveDataQuote(this.fixtures[mapping.baselineId], {
      baselineId: mapping.baselineId,
      providerSymbol: mapping.providerSymbol,
      receivedAt,
      staleAfterMs: this.staleAfterMs,
    });
  }
}

export const defaultTwelveDataQuoteFixtures: Partial<Record<ProviderSymbolMapping["baselineId"], unknown>> = {
  "kospi-composite": {
    symbol: "KOSPI",
    name: "KOSPI Composite",
    datetime: "2026-06-24T06:30:00.000Z",
    close: "3090.12",
    previous_close: "3055.20",
    change: "34.92",
    percent_change: "1.143",
    is_market_open: false,
  },
  "nasdaq-composite": {
    symbol: "IXIC",
    name: "NASDAQ Composite",
    datetime: "2026-06-24T20:00:00.000Z",
    close: "17920.40",
    previous_close: "17688.10",
    change: "232.30",
    percent_change: "1.313",
    is_market_open: false,
  },
  "bitcoin-usd": {
    symbol: "BTC/USD",
    name: "Bitcoin / US Dollar",
    timestamp: 1782335400,
    close: "64210.12000",
    previous_close: "63100.00000",
    change: "1110.12000",
    percent_change: "1.759",
    is_market_open: true,
  },
  "gold-usd": {
    symbol: "XAU/USD",
    name: "Gold / US Dollar",
    datetime: "2026-06-24T20:00:00.000Z",
    close: "2340.50",
    previous_close: "2322.10",
    change: "18.40",
    percent_change: "0.792",
    is_market_open: false,
  },
  "usd-krw": {
    symbol: "USD/KRW",
    name: "US Dollar / South Korean Won",
    datetime: "2026-06-24T21:00:00.000Z",
    close: "1388.10",
    previous_close: "1381.70",
    change: "6.40",
    percent_change: "0.463",
    is_market_open: true,
  },
  "jpy-krw": {
    symbol: "JPY/KRW",
    name: "Japanese Yen / South Korean Won",
    datetime: "2026-06-24T21:00:00.000Z",
    close: "9.48",
    previous_close: "9.44",
    change: "0.04",
    percent_change: "0.424",
    is_market_open: true,
  },
};
