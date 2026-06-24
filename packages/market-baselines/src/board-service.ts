import type {
  IndicatorObservation,
  IndicatorObservationRepository,
} from "@peak-detective/core";
import {
  type MarketBaselineDefinition,
  type MarketBaselineFreshnessStatus,
  type MarketBaselineId,
  marketBaselineDefinitions,
  marketBaselineValueDefinitionKey,
} from "./provider-contract.ts";

export interface MarketBaselineBoardItem {
  id: MarketBaselineId;
  displayName: string;
  value: string | null;
  unit: string;
  compareValue: string | null;
  change: string | null;
  changePercent: string | null;
  observedAt: Date | null;
  storedAt: Date | null;
  freshnessStatus: MarketBaselineFreshnessStatus;
  marketStatus: "open" | "closed" | "unknown";
  message: string | null;
}

export interface MarketBaselineBoardService {
  getMarketBaselineBoard(): Promise<MarketBaselineBoardItem[]>;
}

export function createMarketBaselineBoardService(
  repository: IndicatorObservationRepository,
  baselines: readonly MarketBaselineDefinition[] = marketBaselineDefinitions,
): MarketBaselineBoardService {
  return {
    async getMarketBaselineBoard() {
      return Promise.all(
        baselines.map(async (baseline) =>
          toBoardItem(
            baseline,
            await repository.findLatestIndicatorObservation(
              baseline.id,
              marketBaselineValueDefinitionKey(baseline.id),
            ),
          ),
        ),
      );
    },
  };
}

export function createMissingMarketBaselineBoard(
  message = "기준선 데이터를 불러오지 못했습니다.",
  baselines: readonly MarketBaselineDefinition[] = marketBaselineDefinitions,
): MarketBaselineBoardItem[] {
  return baselines.map((baseline) => ({
    id: baseline.id,
    displayName: baseline.displayName,
    value: null,
    unit: baseline.unit,
    compareValue: null,
    change: null,
    changePercent: null,
    observedAt: null,
    storedAt: null,
    freshnessStatus: "failed",
    marketStatus: "unknown",
    message,
  }));
}

function toBoardItem(
  baseline: MarketBaselineDefinition,
  observation: IndicatorObservation | null,
): MarketBaselineBoardItem {
  if (observation === null) {
    return {
      id: baseline.id,
      displayName: baseline.displayName,
      value: null,
      unit: baseline.unit,
      compareValue: null,
      change: null,
      changePercent: null,
      observedAt: null,
      storedAt: null,
      freshnessStatus: "missing",
      marketStatus: "unknown",
      message: "아직 수집된 기준선 값이 없습니다.",
    };
  }

  return {
    id: baseline.id,
    displayName: baseline.displayName,
    value: observation.rawValue,
    unit: baseline.unit,
    compareValue: readNullableString(observation.sourceMetadata.compareValue),
    change: readNullableString(observation.sourceMetadata.change),
    changePercent: readNullableString(observation.sourceMetadata.changePercent),
    observedAt: observation.observedAt,
    storedAt: observation.storedAt,
    freshnessStatus: observation.status,
    marketStatus: readMarketStatus(observation.sourceMetadata.marketStatus),
    message: messageFor(observation.status),
  };
}

function readNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function readMarketStatus(value: unknown): "open" | "closed" | "unknown" {
  return value === "open" || value === "closed" ? value : "unknown";
}

function messageFor(status: MarketBaselineFreshnessStatus): string | null {
  if (status === "stale") {
    return "마지막 정상 값이 오래되었습니다.";
  }

  if (status === "delayed") {
    return "지연 제공된 값입니다.";
  }

  if (status === "failed") {
    return "수집 실패 후 마지막 값을 표시합니다.";
  }

  if (status === "missing") {
    return "아직 수집된 기준선 값이 없습니다.";
  }

  return null;
}
