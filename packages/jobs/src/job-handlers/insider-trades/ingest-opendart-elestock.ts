import type {
  InsiderTransactionRepository,
  JobRunRepository,
} from "@peak-detective/core";
import {
  toOpenDartElestockRepositoryInputs,
  type DartElestockIssuer,
  type OpenDartElestockProviderClient,
} from "@peak-detective/insider-trades";

export const ingestOpenDartElestockJobKind = "insider-trades:ingest-opendart-elestock";

export interface IngestOpenDartElestockDependencies {
  insiderTransactionRepository: InsiderTransactionRepository;
  jobRunRepository: JobRunRepository;
  providerClient: OpenDartElestockProviderClient;
  now?: () => Date;
}

export interface IngestOpenDartElestockOptions {
  issuers: readonly DartElestockIssuer[];
  jobKind?: string;
  scheduledFor?: Date;
}

export interface IngestOpenDartElestockSummary {
  jobRunId: string;
  status: "succeeded" | "partial" | "failed";
  issuerCount: number;
  requestCount: number;
  reportCount: number;
  processedFilingCount: number;
  storedTransactionCount: number;
  failureCount: number;
  failure: OpenDartElestockIngestFailure | null;
  repositoryFailures: OpenDartElestockRepositoryFailure[];
}

export interface OpenDartElestockIngestFailure {
  reason: string;
  message: string;
}

export interface OpenDartElestockRepositoryFailure {
  accessionNumber: string;
  sourceUrl: string;
  reason: "repository_error";
  message: string;
}

export async function ingestOpenDartElestock(
  dependencies: IngestOpenDartElestockDependencies,
  options: IngestOpenDartElestockOptions,
): Promise<IngestOpenDartElestockSummary> {
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobKind = options.jobKind ?? ingestOpenDartElestockJobKind;
  const target = options.issuers.map((issuer) => issuer.stockCode).join(",");
  const jobRun = await dependencies.jobRunRepository.startJobRun({
    kind: jobKind,
    target,
    scheduledFor: options.scheduledFor ?? null,
    metadata: {
      issuerCount: options.issuers.length,
      issuers: options.issuers.map((issuer) => ({
        corpCode: issuer.corpCode,
        stockCode: issuer.stockCode,
        displayName: issuer.displayName,
      })),
      scheduledFor: options.scheduledFor?.toISOString() ?? null,
      startedAt: startedAt.toISOString(),
    },
  });

  const receivedAt = now();
  const result = await dependencies.providerClient.fetchElestockReports({
    issuers: options.issuers,
    receivedAt,
  });

  if (!result.ok) {
    const failure = {
      reason: result.reason,
      message: result.message,
    };
    await dependencies.jobRunRepository.finishJobRun({
      id: jobRun.id,
      status: "failed",
      processedCount: 0,
      errorSummary: result.reason,
      metadata: {
        issuerCount: options.issuers.length,
        requestCount: result.requestCount,
        reportCount: 0,
        processedFilingCount: 0,
        storedTransactionCount: 0,
        failure,
      },
      finishedAt: now(),
    });

    return {
      jobRunId: jobRun.id,
      status: "failed",
      issuerCount: options.issuers.length,
      requestCount: result.requestCount,
      reportCount: 0,
      processedFilingCount: 0,
      storedTransactionCount: 0,
      failureCount: 1,
      failure,
      repositoryFailures: [],
    };
  }

  const inputs = toOpenDartElestockRepositoryInputs(result.reports, { receivedAt });
  const repositoryFailures: OpenDartElestockRepositoryFailure[] = [];
  let processedFilingCount = 0;
  let storedTransactionCount = 0;

  for (const input of inputs) {
    try {
      const stored = await dependencies.insiderTransactionRepository.upsertSourceFilingWithTransactions(input);
      processedFilingCount += 1;
      storedTransactionCount += stored.transactions.length;
    } catch (error) {
      repositoryFailures.push({
        accessionNumber: input.filing.accessionNumber,
        sourceUrl: input.filing.sourceUrl,
        reason: "repository_error",
        message: error instanceof Error ? error.message : "Unknown repository error",
      });
    }
  }

  const status = statusFor(processedFilingCount, repositoryFailures.length);
  await dependencies.jobRunRepository.finishJobRun({
    id: jobRun.id,
    status,
    processedCount: processedFilingCount,
    errorSummary: repositoryFailures.length === 0 ? null : summarizeRepositoryFailures(repositoryFailures),
    metadata: {
      issuerCount: options.issuers.length,
      requestCount: result.requestCount,
      reportCount: result.reports.length,
      processedFilingCount,
      storedTransactionCount,
      failureCount: repositoryFailures.length,
      repositoryFailures,
    },
    finishedAt: now(),
  });

  return {
    jobRunId: jobRun.id,
    status,
    issuerCount: options.issuers.length,
    requestCount: result.requestCount,
    reportCount: result.reports.length,
    processedFilingCount,
    storedTransactionCount,
    failureCount: repositoryFailures.length,
    failure: null,
    repositoryFailures,
  };
}

function statusFor(processedFilingCount: number, failureCount: number): "succeeded" | "partial" | "failed" {
  if (failureCount === 0) {
    return "succeeded";
  }

  return processedFilingCount > 0 ? "partial" : "failed";
}

function summarizeRepositoryFailures(failures: readonly OpenDartElestockRepositoryFailure[]): string {
  return failures
    .map((failure) => `${failure.accessionNumber}:${failure.reason}`)
    .join(", ");
}
