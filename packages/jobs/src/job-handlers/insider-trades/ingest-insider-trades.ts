import type {
  InsiderTransaction,
  InsiderTransactionRepository,
  JobRunRepository,
  UpsertSourceFilingWithTransactionsInput,
} from "@peak-detective/core";
import {
  type InsiderTradeFilingProviderRunMetadata,
  type InsiderTradeFilingProviderWithRunMetadata,
  type SecForm4NonDerivativeTransaction,
  type SecForm4OwnershipDocument,
  parseSecForm4OwnershipXml,
} from "@peak-detective/insider-trades";
import type {
  InsiderTradeFilingProvider,
  InsiderTradeOwnershipXmlFiling,
} from "./fixture-provider.js";

export const ingestInsiderTradesJobKind = "ingest-insider-trades";

export interface IngestInsiderTradesDependencies {
  insiderTransactionRepository: InsiderTransactionRepository;
  jobRunRepository: JobRunRepository;
  filingProvider: InsiderTradeFilingProvider;
  now?: () => Date;
}

export interface IngestInsiderTradesOptions {
  jobKind?: string;
  scheduledFor?: Date;
  target?: string;
}

export interface IngestInsiderTradesSummary {
  jobRunId: string;
  status: "succeeded" | "partial" | "failed";
  attemptedFilingCount: number;
  processedFilingCount: number;
  storedTransactionCount: number;
  failureCount: number;
  providerMetadata: InsiderTradeFilingProviderRunMetadata | null;
  failures: InsiderTradeIngestFailure[];
}

export type InsiderTradeIngestFailure =
  | {
      stage: "list_filings";
      reason: string;
      message: string;
    }
  | {
      stage: "parse" | "repository";
      accessionNumber: string;
      sourceUrl: string;
      reason: string;
      message: string;
    };

export async function ingestInsiderTrades(
  dependencies: IngestInsiderTradesDependencies,
  options: IngestInsiderTradesOptions = {},
): Promise<IngestInsiderTradesSummary> {
  const now = dependencies.now ?? (() => new Date());
  const startedAt = now();
  const jobRun = await dependencies.jobRunRepository.startJobRun({
    kind: options.jobKind ?? ingestInsiderTradesJobKind,
    target: options.target ?? "insider-trades",
    scheduledFor: options.scheduledFor,
    metadata: {
      startedAt: startedAt.toISOString(),
      scheduledFor: options.scheduledFor?.toISOString() ?? null,
    },
  });

  let filings: InsiderTradeOwnershipXmlFiling[];
  try {
    filings = await dependencies.filingProvider.listOwnershipXmlFilings();
  } catch (error) {
    const providerMetadata = readProviderMetadata(dependencies.filingProvider);
    const failures: InsiderTradeIngestFailure[] = [
      {
        stage: "list_filings",
        reason: "provider_error",
        message: error instanceof Error ? error.message : "Unknown provider error",
      },
    ];

    await dependencies.jobRunRepository.finishJobRun({
      id: jobRun.id,
      status: "failed",
      processedCount: 0,
      errorSummary: summarizeIngestFailures(failures, providerMetadata),
      metadata: {
        attemptedFilingCount: 0,
        processedFilingCount: 0,
        storedTransactionCount: 0,
        failureCount: failures.length + (providerMetadata?.providerFailureCount ?? 0),
        providerMetadata,
        failures,
      },
      finishedAt: now(),
    });

    return {
      jobRunId: jobRun.id,
      status: "failed",
      attemptedFilingCount: 0,
      processedFilingCount: 0,
      storedTransactionCount: 0,
      failureCount: failures.length + (providerMetadata?.providerFailureCount ?? 0),
      providerMetadata,
      failures,
    };
  }

  const failures: InsiderTradeIngestFailure[] = [];
  let processedFilingCount = 0;
  let storedTransactionCount = 0;
  const providerMetadata = readProviderMetadata(dependencies.filingProvider);

  for (const filing of filings) {
    const parseResult = parseSecForm4OwnershipXml(filing.ownershipXml, {
      accessionNumber: filing.accessionNumber,
      sourceUrl: filing.sourceUrl,
      receivedAt: filing.receivedAt,
    });

    if (!parseResult.ok) {
      failures.push({
        stage: "parse",
        accessionNumber: filing.accessionNumber,
        sourceUrl: filing.sourceUrl,
        reason: parseResult.reason,
        message: parseResult.message,
      });
      continue;
    }

    try {
      const stored = await dependencies.insiderTransactionRepository.upsertSourceFilingWithTransactions(
        toRepositoryInput(filing, parseResult.document),
      );
      processedFilingCount += 1;
      storedTransactionCount += stored.transactions.length;
    } catch (error) {
      failures.push({
        stage: "repository",
        accessionNumber: filing.accessionNumber,
        sourceUrl: filing.sourceUrl,
        reason: "repository_error",
        message: error instanceof Error ? error.message : "Unknown repository error",
      });
    }
  }

  const failureCount = failures.length + (providerMetadata?.providerFailureCount ?? 0);
  const status = statusFor(processedFilingCount, failureCount);
  await dependencies.jobRunRepository.finishJobRun({
    id: jobRun.id,
    status,
    processedCount: processedFilingCount,
    errorSummary: summarizeIngestFailures(failures, providerMetadata),
    metadata: {
      source: [...new Set(filings.map((filing) => filing.source))],
      attemptedFilingCount: filings.length,
      processedFilingCount,
      storedTransactionCount,
      failureCount,
      providerMetadata,
      failures,
    },
    finishedAt: now(),
  });

  return {
    jobRunId: jobRun.id,
    status,
    attemptedFilingCount: filings.length,
    processedFilingCount,
    storedTransactionCount,
    failureCount,
    providerMetadata,
    failures,
  };
}

export function toRepositoryInput(
  filing: InsiderTradeOwnershipXmlFiling,
  document: SecForm4OwnershipDocument,
): UpsertSourceFilingWithTransactionsInput {
  return {
    filing: {
      source: filing.source,
      issuerCik: document.issuer.cik,
      accessionNumber: filing.accessionNumber,
      formType: document.documentType,
      filedAt: filing.filedAt,
      receivedAt: filing.receivedAt,
      sourceUrl: filing.sourceUrl,
      sourceHash: filing.sourceHash,
      amendedAccessionNumber: null,
      isLatest: true,
      parseStatus: "parsed",
      parseError: null,
      metadata: {
        issuerName: document.issuer.name,
        issuerTradingSymbol: document.issuer.tradingSymbol,
        periodOfReport: document.periodOfReport.toISOString(),
        aff10b5One: document.aff10b5One,
        footnoteCount: document.footnotes.length,
      },
    },
    transactions: document.nonDerivativeTransactions.map((transaction) =>
      toRepositoryTransaction(document, transaction),
    ),
  };
}

function toRepositoryTransaction(
  document: SecForm4OwnershipDocument,
  transaction: SecForm4NonDerivativeTransaction,
): Omit<InsiderTransaction, "id" | "sourceFilingId"> {
  const owner =
    document.reportingOwners.find((candidate) => candidate.cik === transaction.reportingOwnerCik) ??
    document.reportingOwners[0] ??
    null;

  return {
    transactionId: transaction.transactionId,
    reportingOwnerCik: transaction.reportingOwnerCik,
    reportingOwnerName: owner?.name ?? null,
    reportingOwnerRelationship: owner?.relationship ?? null,
    securityTitle: transaction.securityTitle,
    transactionDate: transaction.transactionDate,
    transactionCode: transaction.transactionCode,
    acquiredDisposedCode: transaction.acquiredDisposedCode,
    shares: normalizeDecimal(transaction.shares),
    pricePerShare: normalizeDecimal(transaction.pricePerShare),
    postTransactionShares: normalizeDecimal(transaction.postTransactionShares),
    directOrIndirectOwnership: transaction.directOrIndirectOwnership,
    plannedStatus: transaction.plannedStatus,
    category: transaction.category,
    excludedReason: transaction.excludedReason,
    footnoteIds: transaction.footnoteIds,
    footnoteTexts: transaction.footnoteTexts,
    metadata: {
      accessionNumber: document.accessionNumber,
      sourceUrl: document.sourceUrl,
    },
  };
}

function normalizeDecimal(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const [whole, fraction = ""] = value.split(".");
  return `${whole}.${fraction.padEnd(8, "0").slice(0, 8)}`;
}

function statusFor(processedFilingCount: number, failureCount: number): "succeeded" | "partial" | "failed" {
  if (failureCount === 0) {
    return "succeeded";
  }

  return processedFilingCount > 0 ? "partial" : "failed";
}

function summarizeFailures(failures: InsiderTradeIngestFailure[]): string {
  return failures
    .map((failure) =>
      failure.stage === "list_filings"
        ? `${failure.stage}:${failure.reason}`
        : `${failure.accessionNumber}:${failure.reason}`,
    )
    .join(", ");
}

function summarizeIngestFailures(
  failures: InsiderTradeIngestFailure[],
  providerMetadata: InsiderTradeFilingProviderRunMetadata | null,
): string | null {
  const summaries = [
    ...(failures.length === 0 ? [] : [summarizeFailures(failures)]),
    ...(providerMetadata?.failures.map((failure) => {
      if (failure.stage === "issuer") {
        return `${failure.issuerSymbol}:${failure.reason}`;
      }

      return `${failure.accessionNumber}:${failure.reason}`;
    }) ?? []),
  ];

  return summaries.length === 0 ? null : summaries.join(", ");
}

function readProviderMetadata(
  provider: InsiderTradeFilingProvider,
): InsiderTradeFilingProviderRunMetadata | null {
  const providerWithMetadata = provider as Partial<InsiderTradeFilingProviderWithRunMetadata>;

  return typeof providerWithMetadata.getLastRunMetadata === "function"
    ? providerWithMetadata.getLastRunMetadata()
    : null;
}
