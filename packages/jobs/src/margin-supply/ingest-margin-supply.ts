import type {
  IndicatorObservationRepository,
  JobRunRepository,
} from "@peak-detective/core";
import {
  buildMarginSupplyObservationInputs,
  marginSupplySource,
  type KoreaMarginMarket,
  type MarginSupplyLeveragePoint,
  type MarginSupplyMapSource,
} from "@peak-detective/market-baselines";

export const ingestMarginSupplyJobKind = "ingest-margin-supply";
export const freeSisStockFundsSourceUrl =
  "https://freesis.kofia.or.kr/stat/FreeSIS.do?parentDivId=MSIS10000000000000&serviceId=STATSCU0100000060";
export const freeSisCreditBalanceSourceUrl =
  "https://freesis.kofia.or.kr/stat/FreeSIS.do?parentDivId=MSIS10000000000000&serviceId=STATSCU0100000070";

export interface MarginSupplyLeverageProvider {
  fetchLeveragePoints(input: {
    market: KoreaMarginMarket;
    receivedAt: Date;
  }): Promise<{
    source: MarginSupplyMapSource;
    points: readonly MarginSupplyLeveragePoint[];
  }>;
}

export interface IngestMarginSupplyDependencies {
  observationRepository: IndicatorObservationRepository;
  jobRunRepository: JobRunRepository;
  provider: MarginSupplyLeverageProvider;
  now?: () => Date;
}

export interface IngestMarginSupplyOptions {
  market?: KoreaMarginMarket;
}

export interface IngestMarginSupplySummary {
  jobRunId: string;
  status: "succeeded" | "failed";
  market: KoreaMarginMarket;
  processedCount: number;
  observedDateCount: number;
  errorMessage: string | null;
}

export async function ingestMarginSupply(
  dependencies: IngestMarginSupplyDependencies,
  options: IngestMarginSupplyOptions = {},
): Promise<IngestMarginSupplySummary> {
  const market = options.market ?? "KOSPI";
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobRun = await dependencies.jobRunRepository.startJobRun({
    kind: ingestMarginSupplyJobKind,
    target: market,
    metadata: {
      market,
      source: marginSupplySource,
      startedAt: startedAt.toISOString(),
    },
  });

  try {
    const receivedAt = now();
    const result = await dependencies.provider.fetchLeveragePoints({ market, receivedAt });
    const observations = buildMarginSupplyObservationInputs({
      market,
      points: result.points,
      receivedAt,
      sourceUrl: result.source.sourceUrl,
    });

    for (const observation of observations) {
      await dependencies.observationRepository.upsertIndicatorObservation(observation);
    }

    await dependencies.jobRunRepository.finishJobRun({
      id: jobRun.id,
      status: "succeeded",
      processedCount: observations.length,
      metadata: {
        market,
        source: result.source,
        observedDateCount: result.points.length,
        processedCount: observations.length,
      },
      finishedAt: now(),
    });

    return {
      jobRunId: jobRun.id,
      status: "succeeded",
      market,
      processedCount: observations.length,
      observedDateCount: result.points.length,
      errorMessage: null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown margin supply ingest failure";

    await dependencies.jobRunRepository.finishJobRun({
      id: jobRun.id,
      status: "failed",
      processedCount: 0,
      errorSummary: errorMessage,
      metadata: {
        market,
        source: marginSupplySource,
        errorMessage,
      },
      finishedAt: now(),
    });

    return {
      jobRunId: jobRun.id,
      status: "failed",
      market,
      processedCount: 0,
      observedDateCount: 0,
      errorMessage,
    };
  }
}
