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
  sparkline: MarketBaselineSparklinePoint[];
}

export interface MarketBaselineSparklinePoint {
  observedAt: Date;
  value: number;
}

export interface MarketBaselineBoardService {
  getMarketBaselineBoard(): Promise<MarketBaselineBoardItem[]>;
}

export interface MarketBaselineBoardServiceOptions {
  historyDays?: number;
  now?: () => Date;
}

export function createMarketBaselineBoardService(
  repository: IndicatorObservationRepository,
  baselines: readonly MarketBaselineDefinition[] = marketBaselineDefinitions,
  options: MarketBaselineBoardServiceOptions = {},
): MarketBaselineBoardService {
  return {
    async getMarketBaselineBoard() {
      const historyDays = options.historyDays ?? 30;
      const to = options.now?.() ?? new Date();
      const from = subtractDays(to, historyDays);

      return Promise.all(
        baselines.map(async (baseline) => {
          const definitionKey = marketBaselineValueDefinitionKey(baseline.id);
          const [latestObservation, history] = await Promise.all([
            repository.findLatestIndicatorObservation(baseline.id, definitionKey),
            repository.findIndicatorObservationsInRange({
              instrumentSymbol: baseline.id,
              definitionKey,
              from,
              to,
            }),
          ]);

          return toBoardItem(baseline, latestObservation, history);
        }),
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
    sparkline: [],
  }));
}

function toBoardItem(
  baseline: MarketBaselineDefinition,
  observation: IndicatorObservation | null,
  history: IndicatorObservation[],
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
      sparkline: toSparkline(history),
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
    sparkline: toSparkline(history),
  };
}

function toSparkline(history: IndicatorObservation[]): MarketBaselineSparklinePoint[] {
  return history
    .map((observation) => ({
      observedAt: observation.observedAt,
      value: Number(observation.rawValue),
    }))
    .filter((point) => Number.isFinite(point.value))
    .sort((a, b) => a.observedAt.getTime() - b.observedAt.getTime());
}

function subtractDays(value: Date, days: number): Date {
  return new Date(value.getTime() - days * 24 * 60 * 60 * 1000);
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
