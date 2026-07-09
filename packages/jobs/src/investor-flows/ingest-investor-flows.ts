import type {
  InvestorFlowMarket,
  InvestorFlowObservationRepository,
  JobRunRepository,
  UpsertInvestorFlowObservationInput,
} from "@peak-detective/core";

export const ingestInvestorFlowsJobKind = "ingest-investor-flows";

export interface InvestorFlowProviderClient {
  fetchDailyMarketInvestorFlows(
    query: InvestorFlowProviderQuery,
  ): Promise<InvestorFlowProviderResult>;
}

export interface InvestorFlowProviderQuery {
  market: InvestorFlowMarket;
  from: Date;
  to: Date;
  receivedAt: Date;
}

export type InvestorFlowProviderResult =
  | {
      ok: true;
      observations: UpsertInvestorFlowObservationInput[];
      requestCount: number;
    }
  | {
      ok: false;
      reason: string;
      message: string;
      requestCount: number;
    };

export interface IngestInvestorFlowsDependencies {
  investorFlowObservationRepository: InvestorFlowObservationRepository;
  jobRunRepository: JobRunRepository;
  providerClient: InvestorFlowProviderClient;
  now?: () => Date;
}

export interface IngestInvestorFlowsOptions {
  market?: InvestorFlowMarket;
  from: Date;
  to: Date;
  jobKind?: string;
  scheduledFor?: Date;
}

export interface IngestInvestorFlowsSummary {
  jobRunId: string;
  status: "succeeded" | "failed";
  market: InvestorFlowMarket;
  from: string;
  to: string;
  processedCount: number;
  requestCount: number;
  failure: InvestorFlowIngestFailure | null;
}

export interface InvestorFlowIngestFailure {
  reason: string;
  message: string;
}

export async function ingestInvestorFlows(
  dependencies: IngestInvestorFlowsDependencies,
  options: IngestInvestorFlowsOptions,
): Promise<IngestInvestorFlowsSummary> {
  const now = dependencies.now ?? (() => new Date());
  const market = options.market ?? "KOSPI";
  const startedAt = now();
  const jobRun = await dependencies.jobRunRepository.startJobRun({
    kind: options.jobKind ?? ingestInvestorFlowsJobKind,
    target: `${market}:${formatDate(options.from)}:${formatDate(options.to)}`,
    scheduledFor: options.scheduledFor ?? null,
    metadata: {
      market,
      from: formatDate(options.from),
      to: formatDate(options.to),
      scheduledFor: options.scheduledFor?.toISOString() ?? null,
      startedAt: startedAt.toISOString(),
    },
  });

  const receivedAt = now();
  const result = await dependencies.providerClient.fetchDailyMarketInvestorFlows({
    market,
    from: options.from,
    to: options.to,
    receivedAt,
  });

  if (!result.ok) {
    await dependencies.jobRunRepository.finishJobRun({
      id: jobRun.id,
      status: "failed",
      processedCount: 0,
      errorSummary: result.reason,
      metadata: {
        market,
        from: formatDate(options.from),
        to: formatDate(options.to),
        requestCount: result.requestCount,
        failure: {
          reason: result.reason,
          message: result.message,
        },
      },
      finishedAt: now(),
    });

    return {
      jobRunId: jobRun.id,
      status: "failed",
      market,
      from: formatDate(options.from),
      to: formatDate(options.to),
      processedCount: 0,
      requestCount: result.requestCount,
      failure: {
        reason: result.reason,
        message: result.message,
      },
    };
  }

  const stored = await dependencies.investorFlowObservationRepository.upsertInvestorFlowObservations(
    result.observations,
  );
  await dependencies.jobRunRepository.finishJobRun({
    id: jobRun.id,
    status: "succeeded",
    processedCount: stored.length,
    metadata: {
      market,
      from: formatDate(options.from),
      to: formatDate(options.to),
      requestCount: result.requestCount,
      processedCount: stored.length,
      observedDateCount: new Set(stored.map((observation) => formatDate(observation.observedOn))).size,
    },
    finishedAt: now(),
  });

  return {
    jobRunId: jobRun.id,
    status: "succeeded",
    market,
    from: formatDate(options.from),
    to: formatDate(options.to),
    processedCount: stored.length,
    requestCount: result.requestCount,
    failure: null,
  };
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
