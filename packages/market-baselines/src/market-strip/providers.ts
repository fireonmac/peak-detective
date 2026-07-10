import type {
  MarketStripPoint,
  MarketStripProvider,
  MarketStripSeriesResult,
  MarketStripStatus,
} from "./contract.ts";
import { z } from "zod";

const yahooChartPayloadSchema = z.object({
  chart: z.object({
    result: z.array(
      z.object({
        timestamp: z.array(z.number()).optional(),
        meta: z.object({
          chartPreviousClose: z.number().optional(),
          regularMarketPreviousClose: z.number().optional(),
        }).passthrough().optional(),
        indicators: z.object({
          quote: z.array(
            z.object({
              close: z.array(z.number().nullable()).optional(),
            }).passthrough(),
          ).optional(),
        }).passthrough().optional(),
      }).passthrough(),
    ).nullable().optional(),
  }).passthrough(),
}).passthrough();

const coinbaseTickerPayloadSchema = z.object({
  price: z.union([z.string(), z.number()]),
  time: z.string().optional(),
}).passthrough();

export function createStaticMarketStripProvider(
  id: string,
  seriesBySourceKey: ReadonlyMap<string, MarketStripPoint[]>,
  options: {
    status?: Extract<MarketStripStatus, "fresh" | "delayed">;
    sourceLabelPrefix?: string;
  } = {},
): MarketStripProvider {
  return {
    id,
    async getSeries(sourceKey) {
      const points = seriesBySourceKey.get(sourceKey);
      if (points === undefined) {
        return failedSeries(options.sourceLabelPrefix ?? id, `No static source for ${sourceKey}.`);
      }

      return {
        ok: true,
        points,
        sourceLabel: options.sourceLabelPrefix === undefined ? sourceKey : `${options.sourceLabelPrefix} ${sourceKey}`,
        status: options.status ?? "fresh",
        message: null,
      };
    },
  };
}

export function parseFredCsv(input: string, seriesId: string): MarketStripPoint[] {
  const rows = input.trim().split(/\r?\n/);
  const [header, ...body] = rows;

  if (header !== `observation_date,${seriesId}`) {
    throw new Error(`Unexpected FRED CSV header for ${seriesId}.`);
  }

  return body
    .map((row) => {
      const [date, rawValue] = row.split(",");
      if (rawValue === undefined || rawValue.trim().length === 0) {
        return null;
      }

      const value = Number(rawValue);
      const observedAt = new Date(`${date}T00:00:00.000Z`);

      if (!date || !Number.isFinite(value) || !Number.isFinite(observedAt.getTime())) {
        return null;
      }

      return { observedAt, value };
    })
    .filter((item): item is MarketStripPoint => item !== null);
}

export function parseYahooChart(
  input: unknown,
  context: {
    sourceKey?: string;
    sourceLabel: string;
    receivedAt: Date;
    delayedAfterMs?: number;
  },
): MarketStripSeriesResult {
  const parsed = yahooChartPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return failedSeries(context.sourceLabel, "Yahoo Finance response does not match the chart schema.");
  }

  const result = parsed.data.chart.result?.[0] ?? null;
  if (result === null) {
    return failedSeries(context.sourceLabel, "Yahoo Finance chart result is missing.");
  }

  const timestamps = result.timestamp ?? null;
  const quote = result.indicators?.quote?.[0] ?? null;
  const closes = quote?.close ?? null;

  if (timestamps === null || closes === null || timestamps.length === 0) {
    return failedSeries(context.sourceLabel, "Yahoo Finance chart points are missing.");
  }

  const numericPoints = timestamps
    .map((timestamp, index) => ({
      observedAt: new Date(timestamp * 1000),
      value: closes[index] ?? null,
    }))
    .filter(
      (point): point is MarketStripPoint =>
        point.value !== null &&
        Number.isFinite(point.value) &&
        Number.isFinite(point.observedAt.getTime()),
    );

  const latest = numericPoints.at(-1);
  if (latest === undefined) {
    return failedSeries(context.sourceLabel, "Yahoo Finance chart has no numeric close values.");
  }

  const compareValue = result.meta?.chartPreviousClose ?? result.meta?.regularMarketPreviousClose ?? null;
  const points =
    compareValue === null
      ? [latest]
      : [
          {
            observedAt: new Date(latest.observedAt.getTime() - 1),
            value: compareValue,
          },
          latest,
        ];

  return {
    ok: true,
    points,
    sourceLabel: context.sourceLabel,
    status: freshnessStatus(latest.observedAt, context.receivedAt, context.delayedAfterMs ?? 20 * 60 * 1000),
    message: null,
  };
}

export function parseCoinbaseTicker(input: unknown, receivedAt: Date): MarketStripSeriesResult | null {
  const parsed = coinbaseTickerPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return null;
  }

  const price = Number(parsed.data.price);
  const time = parsed.data.time === undefined ? receivedAt : new Date(parsed.data.time);
  if (!Number.isFinite(price) || !Number.isFinite(time.getTime())) {
    return null;
  }

  return {
    ok: true,
    points: [{ observedAt: time, value: price }],
    sourceLabel: "Coinbase BTC-USD",
    status: freshnessStatus(time, receivedAt, 5 * 60 * 1000),
    message: null,
  };
}

export function createYahooChartProvider(): MarketStripProvider {
  return {
    id: "yahoo-chart",
    async getSeries(sourceKey, context) {
      const sourceLabel = `Yahoo Finance ${sourceKey}`;

      try {
        const response = await context.fetchFn(yahooChartUrl(sourceKey), {
          signal: context.signal ?? AbortSignal.timeout(5_000),
        });

        if (!response.ok) {
          return failedSeries(sourceLabel, `Yahoo Finance ${sourceKey} returned HTTP ${response.status}.`);
        }

        return parseYahooChart(await response.json(), {
          sourceKey,
          sourceLabel,
          receivedAt: context.receivedAt,
        });
      } catch (error) {
        return failedSeries(
          sourceLabel,
          error instanceof Error ? error.message : `Yahoo Finance ${sourceKey} fetch failed.`,
        );
      }
    },
  };
}

export function createCoinbaseTickerProvider(): MarketStripProvider {
  return {
    id: "coinbase-ticker",
    async getSeries(sourceKey, context) {
      const sourceLabel = `Coinbase ${sourceKey}`;

      try {
        const response = await context.fetchFn(
          `https://api.exchange.coinbase.com/products/${encodeURIComponent(sourceKey)}/ticker`,
          {
            signal: context.signal ?? AbortSignal.timeout(5_000),
          },
        );

        if (!response.ok) {
          return failedSeries(sourceLabel, `${sourceLabel} returned HTTP ${response.status}.`);
        }

        return parseCoinbaseTicker(await response.json(), context.receivedAt) ?? failedSeries(
          sourceLabel,
          `${sourceLabel} ticker response is invalid.`,
        );
      } catch (error) {
        return failedSeries(sourceLabel, error instanceof Error ? error.message : `${sourceLabel} fetch failed.`);
      }
    },
  };
}

export function createFredDailyProvider(): MarketStripProvider {
  return {
    id: "fred-daily",
    async getSeries(sourceKey, context) {
      try {
        const response = await context.fetchFn(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${sourceKey}`, {
          signal: context.signal ?? AbortSignal.timeout(5_000),
        });

        if (!response.ok) {
          return failedSeries(`FRED ${sourceKey}`, `FRED ${sourceKey} returned HTTP ${response.status}.`);
        }

        return {
          ok: true,
          points: parseFredCsv(await response.text(), sourceKey),
          sourceLabel: `FRED ${sourceKey}`,
          status: "delayed",
          message: null,
        };
      } catch (error) {
        return failedSeries(
          `FRED ${sourceKey}`,
          error instanceof Error ? error.message : `FRED ${sourceKey} fetch failed.`,
        );
      }
    },
  };
}

export function createPendingMarketStripProvider(): MarketStripProvider {
  return {
    id: "pending-source",
    async getSeries(sourceKey) {
      return {
        ok: false,
        points: [],
        sourceLabel: "source pending",
        status: "missing",
        message: `${sourceKey} source is not configured yet.`,
      };
    },
  };
}

export function failedSeries(sourceLabel: string, message: string): MarketStripSeriesResult {
  return {
    ok: false,
    points: [],
    sourceLabel,
    status: "failed",
    message,
  };
}

function yahooChartUrl(sourceKey: string): string {
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sourceKey)}?range=1d&interval=5m`;
}

function freshnessStatus(
  observedAt: Date,
  receivedAt: Date,
  delayedAfterMs: number,
): Extract<MarketStripStatus, "fresh" | "delayed"> {
  return receivedAt.getTime() - observedAt.getTime() > delayedAfterMs ? "delayed" : "fresh";
}
