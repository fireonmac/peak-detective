import type {
  IndicatorObservationRepository,
  JobRunRepository,
  UpsertIndicatorObservationInput,
} from "@peak-detective/core";
import {
  type MarketBaselineAdapterResult,
  type MarketBaselineDefinition,
  type MarketBaselineObservationDto,
  type ProviderSymbolMapping,
  findMarketBaselineDefinition,
  twelveDataBaselineMappings,
} from "@peak-detective/market-baselines";
import type { MarketBaselineProviderClient } from "./fixture-provider.js";

export const ingestMarketBaselinesJobKind = "ingest-market-baselines";
export const marketBaselineValueDefinitionKeyPrefix = "market_baseline.value";

export interface IngestMarketBaselinesDependencies {
  observationRepository: IndicatorObservationRepository;
  jobRunRepository: JobRunRepository;
  providerClient: MarketBaselineProviderClient;
  now?: () => Date;
}

export interface IngestMarketBaselinesOptions {
  mappings?: readonly ProviderSymbolMapping[];
}

export interface IngestMarketBaselinesSummary {
  jobRunId: string;
  status: "succeeded" | "partial" | "failed";
  attemptedCount: number;
  processedCount: number;
  failureCount: number;
  failures: MarketBaselineIngestFailure[];
}

export interface MarketBaselineIngestFailure {
  baselineId: ProviderSymbolMapping["baselineId"];
  providerSymbol: string;
  reason: string;
  message: string;
}

export async function ingestMarketBaselines(
  dependencies: IngestMarketBaselinesDependencies,
  options: IngestMarketBaselinesOptions = {},
): Promise<IngestMarketBaselinesSummary> {
  const mappings = options.mappings ?? twelveDataBaselineMappings;
  const providers = [...new Set(mappings.map((mapping) => mapping.provider))];
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobRun = await dependencies.jobRunRepository.startJobRun({
    kind: ingestMarketBaselinesJobKind,
    target: "market-baselines",
    metadata: {
      providers,
      baselineCount: mappings.length,
      startedAt: startedAt.toISOString(),
    },
  });
  const failures: MarketBaselineIngestFailure[] = [];
  let processedCount = 0;

  for (const mapping of mappings) {
    const receivedAt = now();

    try {
      const result = await dependencies.providerClient.fetchQuote(mapping, receivedAt);

      if (!result.ok) {
        failures.push(toProviderFailure(result));
        continue;
      }

      await dependencies.observationRepository.upsertIndicatorObservation(
        toObservationInput(result.observation, findMarketBaselineDefinition(mapping.baselineId)),
      );
      processedCount += 1;
    } catch (error) {
      failures.push({
        baselineId: mapping.baselineId,
        providerSymbol: mapping.providerSymbol,
        reason: "repository_error",
        message: error instanceof Error ? error.message : "Unknown repository error",
      });
    }
  }

  const status = statusFor(processedCount, failures.length);
  await dependencies.jobRunRepository.finishJobRun({
    id: jobRun.id,
    status,
    processedCount,
    errorSummary: failures.length === 0 ? null : summarizeFailures(failures),
    metadata: {
      providers,
      attemptedCount: mappings.length,
      processedCount,
      failureCount: failures.length,
      failures,
    },
    finishedAt: now(),
  });

  return {
    jobRunId: jobRun.id,
    status,
    attemptedCount: mappings.length,
    processedCount,
    failureCount: failures.length,
    failures,
  };
}

export function toObservationInput(
  observation: MarketBaselineObservationDto,
  definition: MarketBaselineDefinition,
): UpsertIndicatorObservationInput {
  return {
    instrument: {
      symbol: observation.baselineId,
      name: observation.displayName,
      assetClass: definition.assetClass,
      market: definition.market,
      timezone: definition.timezone,
      source: observation.source.provider,
      sourceMetadata: {
        baselineId: observation.baselineId,
        providerSymbol: observation.source.providerSymbol,
        marketStatus: observation.marketStatus,
      },
    },
    definition: {
      key: `${marketBaselineValueDefinitionKeyPrefix}.${observation.baselineId}`,
      name: `${observation.displayName} value`,
      unit: observation.unit,
      description: "Market baseline current value normalized from provider quote data.",
      source: observation.source.provider,
      sourceMetadata: {
        baselineId: observation.baselineId,
        providerSymbol: observation.source.providerSymbol,
      },
    },
    observedAt: observation.observedAt,
    source: observation.source.provider,
    rawValue: observation.value,
    status: observation.freshnessStatus,
    sourceMetadata: {
      compareValue: observation.compareValue,
      change: observation.change,
      changePercent: observation.changePercent,
      marketStatus: observation.marketStatus,
      providerObservedAt: observation.source.providerObservedAt.toISOString(),
      receivedAt: observation.source.receivedAt.toISOString(),
      rawStatus: observation.source.rawStatus,
      storedAt: observation.storedAt.toISOString(),
    },
  };
}

function toProviderFailure(result: Extract<MarketBaselineAdapterResult, { ok: false }>): MarketBaselineIngestFailure {
  return {
    baselineId: result.baselineId,
    providerSymbol: result.providerSymbol,
    reason: result.reason,
    message: result.message,
  };
}

function statusFor(processedCount: number, failureCount: number): "succeeded" | "partial" | "failed" {
  if (failureCount === 0) {
    return "succeeded";
  }

  return processedCount > 0 ? "partial" : "failed";
}

function summarizeFailures(failures: MarketBaselineIngestFailure[]): string {
  return failures.map((failure) => `${failure.baselineId}:${failure.reason}`).join(", ");
}
