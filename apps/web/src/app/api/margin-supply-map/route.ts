import {
  buildFixtureMarginLeveragePoints,
  buildMarginSupplyLeveragePointsFromObservations,
  buildMarginSupplyMapDto,
  marginSupplyDefinitionKeys,
  normalizeYahooChart,
  yahooMarketSeriesDefinitions,
  yahooSeriesFailure,
  type MarginSupplyPricePoint,
  type MarginSupplyLeveragePoint,
} from "@peak-detective/market-baselines";
import {
  DrizzleIndicatorObservationRepository,
  createDbClient,
  createPool,
} from "@peak-detective/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const receivedAt = new Date();
  const kospiDefinition = yahooMarketSeriesDefinitions.find(
    (definition) => definition.id === "kospi-composite",
  );

  if (kospiDefinition === undefined) {
    return Response.json({ message: "KOSPI definition is missing." }, { status: 500 });
  }

  let priceSeries = yahooSeriesFailure(
    kospiDefinition,
    receivedAt,
    "KOSPI price series has not been loaded.",
  );

  try {
    const response = await fetch(yahooChartUrl(kospiDefinition.providerSymbol), {
      cache: "no-store",
      headers: {
        accept: "application/json",
      },
      signal: AbortSignal.timeout(7_000),
    });

    if (!response.ok) {
      priceSeries = yahooSeriesFailure(
        kospiDefinition,
        receivedAt,
        `Yahoo Finance request failed with HTTP ${response.status}.`,
      );
    } else {
      const payload: unknown = await response.json();
      priceSeries = normalizeYahooChart(payload, {
        definition: kospiDefinition,
        delayedAfterMs: 36 * 60 * 60 * 1000,
        receivedAt,
        staleAfterMs: 7 * 24 * 60 * 60 * 1000,
      }).series;
    }
  } catch (error) {
    priceSeries = yahooSeriesFailure(
      kospiDefinition,
      receivedAt,
      error instanceof Error ? error.message : "Yahoo Finance request failed.",
    );
  }

  const pricePoints = toDailyPricePoints(priceSeries.points);
  if (pricePoints.length === 0) {
    return Response.json(
      {
        message: priceSeries.message ?? "KOSPI price series is empty.",
      },
      { status: 502 },
    );
  }

  const receivedAtIso = receivedAt.toISOString();
  const storedLeverage = await loadStoredLeveragePoints(pricePoints);
  const leveragePoints =
    storedLeverage.points ??
    buildFixtureMarginLeveragePoints(pricePoints.map((point) => point.observedAt));
  const leverageStatus = storedLeverage.points === null ? "fixture" : "live";

  const dto = buildMarginSupplyMapDto({
    market: "KOSPI",
    price: {
      source: {
        provider: "yahoo-finance",
        providerLabel: "Yahoo",
        sourceUrl: "https://query1.finance.yahoo.com/v8/finance/chart/%5EKS11",
        observedAt: priceSeries.observedAt?.toISOString() ?? null,
        receivedAt: receivedAtIso,
        status: priceSeries.freshnessStatus === "failed" ? "failed" : "live",
      },
      points: pricePoints,
    },
    leverage: {
      source: {
        provider: storedLeverage.points === null ? "kofia-freesis-fixture" : "kofia-freesis",
        providerLabel: storedLeverage.points === null ? "fixture" : "FreeSIS",
        sourceUrl:
          "https://freesis.kofia.or.kr/stat/FreeSIS.do?parentDivId=MSIS10000000000000&serviceId=STATSCU0100000060",
        observedAt: leveragePoints.at(-1)?.observedAt ?? null,
        receivedAt: receivedAtIso,
        status: leverageStatus,
      },
      points: leveragePoints,
    },
    receivedAt: receivedAtIso,
  });

  return Response.json(dto, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

async function loadStoredLeveragePoints(
  pricePoints: readonly MarginSupplyPricePoint[],
): Promise<{ points: MarginSupplyLeveragePoint[] | null }> {
  const firstDate = pricePoints[0]?.observedAt;
  const lastDate = pricePoints.at(-1)?.observedAt;

  if (firstDate === undefined || lastDate === undefined) {
    return { points: null };
  }

  const pool = createPool();
  const repository = new DrizzleIndicatorObservationRepository(createDbClient(pool));

  try {
    const from = new Date(`${firstDate}T00:00:00.000Z`);
    const to = new Date(`${lastDate}T23:59:59.999Z`);
    const [creditBalanceObservations, receivableBalanceObservations, forcedSaleObservations] =
      await Promise.all([
        repository.findIndicatorObservationsInRange({
          instrumentSymbol: "KOSPI",
          definitionKey: marginSupplyDefinitionKeys.creditBalanceBillionKrw,
          from,
          to,
        }),
        repository.findIndicatorObservationsInRange({
          instrumentSymbol: "KOSPI",
          definitionKey: marginSupplyDefinitionKeys.receivableBalanceBillionKrw,
          from,
          to,
        }),
        repository.findIndicatorObservationsInRange({
          instrumentSymbol: "KOSPI",
          definitionKey: marginSupplyDefinitionKeys.forcedSaleAmountBillionKrw,
          from,
          to,
        }),
      ]);

    const points = buildMarginSupplyLeveragePointsFromObservations({
      creditBalanceObservations,
      receivableBalanceObservations,
      forcedSaleObservations,
    });

    return { points: points.length > 0 ? points : null };
  } catch {
    return { points: null };
  } finally {
    await pool.end();
  }
}

function yahooChartUrl(symbol: string): string {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
  url.searchParams.set("range", "5y");
  url.searchParams.set("interval", "1d");
  url.searchParams.set("includePrePost", "false");
  return url.toString();
}

function toDailyPricePoints(
  points: readonly { observedAt: Date; value: number }[],
): MarginSupplyPricePoint[] {
  return points
    .map((point) => ({
      observedAt: point.observedAt.toISOString().slice(0, 10),
      indexClose: point.value,
    }))
    .filter((point) => Number.isFinite(point.indexClose));
}
