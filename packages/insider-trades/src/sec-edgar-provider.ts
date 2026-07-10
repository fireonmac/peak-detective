import {
  hashOwnershipXml,
  type InsiderTradeFilingProvider,
  type InsiderTradeFilingProviderFailure,
  type InsiderTradeFilingProviderRunMetadata,
  type InsiderTradeFilingProviderWithRunMetadata,
  type InsiderTradeOwnershipXmlFiling,
} from "./filing-provider.ts";
import { insiderTradeSecIssuers } from "./insider-trade-boards.ts";
import type { InsiderTradeRadarIssuer } from "./radar-service.ts";
import { runSequentialTasks } from "@peak-detective/task-runner";
import { z } from "zod";

export interface SecEdgarFilingProviderOptions {
  issuers?: readonly InsiderTradeRadarIssuer[];
  fetch?: typeof fetch;
  maxFilingsPerIssuer?: number;
  requestDelayMs?: number;
  requestTimeoutMs?: number;
  userAgent?: string;
}

const secRecentFilingsSchema = z.looseObject({
  accessionNumber: z.array(z.string()).optional(),
  acceptanceDateTime: z.array(z.string()).optional(),
  filingDate: z.array(z.string()).optional(),
  form: z.array(z.string()).optional(),
  primaryDocument: z.array(z.string()).optional(),
});

const secCompanySubmissionsResponseSchema = z.looseObject({
  filings: z.looseObject({
    recent: secRecentFilingsSchema.optional(),
  }).optional(),
});

type SecCompanySubmissionsResponse = z.infer<typeof secCompanySubmissionsResponseSchema>;

interface SecFilingCandidate {
  accessionNumber: string;
  filedAt: Date;
  receivedAt: Date;
  sourceUrl: string;
}

export const defaultSecEdgarIssuers: readonly InsiderTradeRadarIssuer[] = insiderTradeSecIssuers;

export class SecEdgarFilingProvider implements InsiderTradeFilingProviderWithRunMetadata {
  private readonly fetcher: typeof fetch;
  private readonly issuers: readonly InsiderTradeRadarIssuer[];
  private readonly maxFilingsPerIssuer: number;
  private readonly requestDelayMs: number;
  private readonly requestTimeoutMs: number;
  private readonly userAgent: string;
  private lastRunMetadata: InsiderTradeFilingProviderRunMetadata | null = null;

  constructor(options: SecEdgarFilingProviderOptions = {}) {
    this.fetcher = options.fetch ?? fetch;
    this.issuers = options.issuers ?? defaultSecEdgarIssuers;
    this.maxFilingsPerIssuer = options.maxFilingsPerIssuer ?? 3;
    this.requestDelayMs = options.requestDelayMs ?? 125;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 10_000;
    this.userAgent =
      options.userAgent ??
      "PeakDetective/0.1 contact@peak-detective.local";
  }

  async listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]> {
    let requestCount = 0;
    const issuerResults = await runSequentialTasks({
      items: this.issuers,
      delayMs: this.requestDelayMs,
      execute: async (issuer, context) => {
        return this.fetchIssuerFilings(issuer, context.signal, () => {
          requestCount += 1;
        });
      },
    });
    const issuerFailures: InsiderTradeFilingProviderFailure[] = issuerResults.results
      .filter((result) => !result.ok)
      .map((result) => ({
        stage: "issuer",
        issuerCik: result.item.issuerCik,
        issuerSymbol: result.item.symbol,
        reason: "provider_error",
        message: result.error.message,
      }));
    const successfulIssuerResults = issuerResults.results.filter(
      (result): result is Extract<typeof result, { ok: true }> => result.ok,
    );
    const skippedFilingFailures = successfulIssuerResults.flatMap(
      (result) => result.value.skippedFilingFailures,
    );

    this.lastRunMetadata = {
      source: "sec-edgar",
      issuerCount: this.issuers.length,
      requestCount,
      providerFailureCount: issuerFailures.length,
      skippedFilingCount: skippedFilingFailures.length,
      failures: [...issuerFailures, ...skippedFilingFailures],
    };

    return successfulIssuerResults.flatMap((result) => result.value.filings);
  }

  getLastRunMetadata(): InsiderTradeFilingProviderRunMetadata | null {
    return this.lastRunMetadata;
  }

  private async fetchIssuerFilings(
    issuer: InsiderTradeRadarIssuer,
    signal: AbortSignal,
    countRequest: () => void,
  ): Promise<{
    filings: InsiderTradeOwnershipXmlFiling[];
    skippedFilingFailures: InsiderTradeFilingProviderFailure[];
  }> {
    const submissions = await this.fetchCompanySubmissions(
      issuer,
      signal,
      countRequest,
    );
    const candidates = readRecentOwnershipCandidates(
      submissions,
      issuer,
      this.maxFilingsPerIssuer,
    );

    if (candidates.length > 0) {
      await this.delay();
    }

    const filingResults = await runSequentialTasks({
      items: candidates,
      delayMs: this.requestDelayMs,
      timeoutMs: this.requestTimeoutMs,
      execute: async (candidate, context) => {
        countRequest();
        const ownershipXml = await this.fetchText(candidate.sourceUrl, context.signal);

        return {
          source: "sec-edgar",
          accessionNumber: candidate.accessionNumber,
          sourceUrl: candidate.sourceUrl,
          filedAt: candidate.filedAt,
          receivedAt: candidate.receivedAt,
          sourceHash: hashOwnershipXml(ownershipXml),
          ownershipXml,
        } satisfies InsiderTradeOwnershipXmlFiling;
      },
    });

    return {
      filings: filingResults.results
        .filter((result): result is Extract<typeof result, { ok: true }> => result.ok)
        .map((result) => result.value),
      skippedFilingFailures: filingResults.results
        .filter((result): result is Extract<typeof result, { ok: false }> => !result.ok)
        .map((result) => ({
          stage: "filing",
          accessionNumber: result.item.accessionNumber,
          sourceUrl: result.item.sourceUrl,
          reason: "filing_unavailable",
          message: result.error.message,
        })),
    };
  }

  private async fetchCompanySubmissions(
    issuer: InsiderTradeRadarIssuer,
    _signal: AbortSignal,
    countRequest: () => void,
  ): Promise<SecCompanySubmissionsResponse> {
    const url = `https://data.sec.gov/submissions/CIK${toTenDigitCik(issuer.issuerCik)}.json`;
    const result = await runSequentialTasks({
      items: [url],
      timeoutMs: this.requestTimeoutMs,
      execute: async (requestUrl, context) => {
        countRequest();
        return this.fetchCompanySubmissionsRequest(requestUrl, context.signal);
      },
    });
    const submissionResult = result.results[0];

    if (submissionResult === undefined || !submissionResult.ok) {
      throw submissionResult?.error ?? new Error(`SEC EDGAR submissions request did not run for ${issuer.symbol}`);
    }

    return submissionResult.value;
  }

  private async fetchCompanySubmissionsRequest(
    url: string,
    signal: AbortSignal,
  ): Promise<SecCompanySubmissionsResponse> {
    const response = await this.fetcher(url, {
      headers: this.headersFor(),
      signal,
    });

    if (!response.ok) {
      throw new Error(`SEC EDGAR JSON request failed: ${response.status} ${url}`);
    }

    const parsed = secCompanySubmissionsResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error(`SEC EDGAR submissions JSON did not match schema: ${parsed.error.issues[0]?.message ?? "unknown schema error"}`);
    }

    return parsed.data;
  }

  private async fetchText(url: string, signal: AbortSignal): Promise<string> {
    const response = await this.fetcher(url, {
      headers: this.headersFor(),
      signal,
    });

    if (!response.ok) {
      throw new Error(`SEC EDGAR filing request failed: ${response.status} ${url}`);
    }

    return response.text();
  }

  private headersFor(): Record<string, string> {
    return {
      "Accept-Encoding": "gzip, deflate",
      "User-Agent": this.userAgent,
    };
  }

  private async delay() {
    if (this.requestDelayMs <= 0) {
      return;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, this.requestDelayMs);
    });
  }
}

function readRecentOwnershipCandidates(
  response: SecCompanySubmissionsResponse,
  issuer: InsiderTradeRadarIssuer,
  maxFilings: number,
): SecFilingCandidate[] {
  const recent = response.filings?.recent;
  const accessionNumbers = toStringArray(recent?.accessionNumber);
  const forms = toStringArray(recent?.form);
  const filingDates = toStringArray(recent?.filingDate);
  const acceptanceDateTimes = toStringArray(recent?.acceptanceDateTime);
  const primaryDocuments = toStringArray(recent?.primaryDocument);
  const candidates: SecFilingCandidate[] = [];

  for (let index = 0; index < accessionNumbers.length; index += 1) {
    const form = forms[index];
    const primaryDocument = primaryDocuments[index];
    const accessionNumber = accessionNumbers[index];
    const filedAt = parseDate(filingDates[index]);
    const receivedAt = parseAcceptanceDate(acceptanceDateTimes[index]);

    if (
      (form !== "4" && form !== "4/A") ||
      primaryDocument === undefined ||
      !primaryDocument.toLowerCase().endsWith(".xml") ||
      filedAt === null ||
      receivedAt === null
    ) {
      continue;
    }

    candidates.push({
      accessionNumber,
      filedAt,
      receivedAt,
      sourceUrl: ownershipXmlUrl(issuer.issuerCik, accessionNumber, primaryDocument),
    });

    if (candidates.length >= maxFilings) {
      break;
    }
  }

  return candidates;
}

function ownershipXmlUrl(
  issuerCik: string,
  accessionNumber: string,
  primaryDocument: string,
): string {
  const cikPath = filingCikPath(accessionNumber) ?? String(Number(issuerCik));
  const accessionPath = accessionNumber.replaceAll("-", "");
  return `https://www.sec.gov/Archives/edgar/data/${cikPath}/${accessionPath}/${rawXmlDocumentName(primaryDocument)}`;
}

function filingCikPath(accessionNumber: string): string | null {
  const [filingCik] = accessionNumber.split("-");

  if (filingCik === undefined || !/^\d+$/.test(filingCik)) {
    return null;
  }

  return String(Number(filingCik));
}

function rawXmlDocumentName(primaryDocument: string): string {
  const parts = primaryDocument.split("/");
  return parts[parts.length - 1] ?? primaryDocument;
}

function parseDate(value: string | undefined): Date | null {
  if (value === undefined) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseAcceptanceDate(value: string | undefined): Date | null {
  if (value === undefined) {
    return null;
  }

  const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function toTenDigitCik(value: string): string {
  return value.replace(/^0+/, "").padStart(10, "0");
}
