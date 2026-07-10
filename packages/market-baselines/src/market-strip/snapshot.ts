import type {
  MarketStripDerivedValue,
  MarketStripItem,
  MarketStripItemDefinition,
  MarketStripPoint,
  MarketStripProvider,
  MarketStripProviderContext,
  MarketStripSeriesResult,
  MarketStripSnapshot,
  MarketStripSourceRunMetadata,
  MarketStripSourceReference,
  MarketStripStatus,
} from "./contract.ts";
import { marketStripLegacyItemDefinitions } from "./definitions.ts";
import { changePercent, formatChangePercent } from "./format.ts";
import { createFredDailyProvider, createPendingMarketStripProvider, failedSeries } from "./providers.ts";
import { runSequentialTasks } from "@peak-detective/task-runner";

const defaultSourceRequestTimeoutMs = 5_000;

export async function getMarketStripSnapshot(options: {
  fetchFn?: typeof fetch;
  now?: () => Date;
  providers?: readonly MarketStripProvider[];
  definitions?: readonly MarketStripItemDefinition[];
  requestDelayMs?: number;
  requestTimeoutMs?: number;
  onSourceRun?: (metadata: MarketStripSourceRunMetadata) => void;
} = {}): Promise<MarketStripSnapshot> {
  const receivedAt = options.now?.() ?? new Date();
  const definitions = options.definitions ?? marketStripLegacyItemDefinitions;
  const context = {
    fetchFn: options.fetchFn ?? fetch,
    receivedAt,
  } satisfies MarketStripProviderContext;
  const providers = new Map(
    (options.providers ?? [createFredDailyProvider(), createPendingMarketStripProvider()]).map((provider) => [
      provider.id,
      provider,
    ]),
  );
  const sourceRun = await readSources(uniqueSources(definitions), providers, context, {
    requestDelayMs: options.requestDelayMs,
    requestTimeoutMs: options.requestTimeoutMs ?? defaultSourceRequestTimeoutMs,
  });
  options.onSourceRun?.(sourceRun.metadata);

  return {
    receivedAt,
    sourceLabel: "market strip providers",
    items: definitions.map((definition) => toMarketStripItem(definition, sourceRun.seriesBySourceId)),
  };
}

export function createMissingMarketStripSnapshot(
  receivedAt: Date = new Date(),
  message = "시장 지표를 불러오지 못했습니다.",
  definitions: readonly MarketStripItemDefinition[] = marketStripLegacyItemDefinitions,
): MarketStripSnapshot {
  return {
    receivedAt,
    sourceLabel: "source unavailable",
    items: definitions.map((definition) =>
      missingItem(
        definition.id,
        definition.label,
        definition.sources.map((source) => source.sourceLabel).join(" + "),
        message,
      ),
    ),
  };
}

async function readSources(
  sources: readonly MarketStripSourceReference[],
  providers: ReadonlyMap<string, MarketStripProvider>,
  context: MarketStripProviderContext,
  options: {
    requestDelayMs?: number;
    requestTimeoutMs?: number;
  },
): Promise<{
  metadata: MarketStripSourceRunMetadata;
  seriesBySourceId: Map<string, MarketStripSeriesResult>;
}> {
  const sourceRun = await runSequentialTasks({
    items: sources,
    delayMs: options.requestDelayMs,
    timeoutMs: options.requestTimeoutMs,
    execute: async (source, taskContext) => {
      const provider = providers.get(source.providerId);
      if (provider === undefined) {
        return [source.id, failedSeries(source.sourceLabel, `Provider ${source.providerId} is not configured.`)] as const;
      }

      return [source.id, await provider.getSeries(source.sourceKey, {
        ...context,
        signal: taskContext.signal,
      })] as const;
    },
  });
  const entries = sourceRun.results.map((result) =>
    result.ok
      ? result.value
      : [result.item.id, failedSeries(result.item.sourceLabel, result.error.message)] as const,
  );
  const successCount = entries.filter((entry) => entry[1].ok).length;

  return {
    metadata: {
      attemptedCount: sourceRun.attemptedCount,
      successCount,
      failureCount: entries.length - successCount,
    },
    seriesBySourceId: new Map(entries),
  };
}

function uniqueSources(definitions: readonly MarketStripItemDefinition[]): MarketStripSourceReference[] {
  const sources = new Map<string, MarketStripSourceReference>();
  for (const definition of definitions) {
    for (const source of definition.sources) {
      sources.set(source.id, source);
    }
  }

  return [...sources.values()];
}

function toMarketStripItem(
  definition: MarketStripItemDefinition,
  seriesBySourceId: ReadonlyMap<string, MarketStripSeriesResult>,
): MarketStripItem {
  const failedSource = definition.sources
    .map((source) => seriesBySourceId.get(source.id))
    .find((result) => result?.ok === false);

  if (failedSource?.ok === false) {
    return missingItem(definition.id, definition.label, failedSource.sourceLabel, failedSource.message, failedSource.status);
  }

  const derived = definition.derive?.(seriesBySourceId) ?? deriveSingleSource(definition, seriesBySourceId);
  if (derived === null) {
    return missingItem(
      definition.id,
      definition.label,
      definition.sources.map((source) => source.sourceLabel).join(" + "),
      definition.missingMessage ?? "최근 관측값이 없습니다.",
      "missing",
    );
  }

  const percent = changePercent(derived.value, derived.compareValue);

  return {
    id: definition.id,
    label: definition.label,
    value: derived.value,
    formattedValue: definition.valueFormatter(derived.value),
    changePercent: percent,
    formattedChangePercent: formatChangePercent(percent),
    observedAt: derived.observedAt,
    status: derived.status,
    sourceLabel: derived.sourceLabel,
    message: null,
  };
}

function deriveSingleSource(
  definition: MarketStripItemDefinition,
  seriesBySourceId: ReadonlyMap<string, MarketStripSeriesResult>,
): MarketStripDerivedValue | null {
  const source = definition.sources[0];
  if (source === undefined) {
    return null;
  }

  const series = seriesBySourceId.get(source.id);
  if (series === undefined || !series.ok) {
    return null;
  }

  const [previous, latest] = lastTwo(series.points);
  if (latest === undefined) {
    return null;
  }

  return {
    value: latest.value,
    compareValue: previous?.value ?? null,
    observedAt: latest.observedAt,
    status: series.status,
    sourceLabel: series.sourceLabel,
  };
}

function missingItem(
  id: MarketStripItem["id"],
  label: string,
  sourceLabel: string,
  message: string,
  status: Extract<MarketStripStatus, "missing" | "failed"> = sourceLabel === "source pending" ? "missing" : "failed",
): MarketStripItem {
  return {
    id,
    label,
    value: null,
    formattedValue: "--",
    changePercent: null,
    formattedChangePercent: "--",
    observedAt: null,
    status,
    sourceLabel,
    message,
  };
}

function lastTwo(observations: readonly MarketStripPoint[]): [MarketStripPoint | undefined, MarketStripPoint | undefined] {
  const ordered = [...observations].sort((a, b) => a.observedAt.getTime() - b.observedAt.getTime());
  return [ordered.at(-2), ordered.at(-1)];
}
