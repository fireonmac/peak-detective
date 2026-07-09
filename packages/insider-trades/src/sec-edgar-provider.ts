import {
  hashOwnershipXml,
  type InsiderTradeFilingProvider,
  type InsiderTradeOwnershipXmlFiling,
} from "./filing-provider.ts";
import type { InsiderTradeRadarIssuer } from "./radar-service.ts";
import { z } from "zod";

export interface SecEdgarFilingProviderOptions {
  issuers?: readonly InsiderTradeRadarIssuer[];
  fetch?: typeof fetch;
  maxFilingsPerIssuer?: number;
  requestDelayMs?: number;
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

export const defaultSecEdgarIssuers: readonly InsiderTradeRadarIssuer[] = [
  { issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" },
  { issuerCik: "0000002488", symbol: "AMD", displayName: "AMD" },
  { issuerCik: "0001730168", symbol: "AVGO", displayName: "Broadcom" },
  { issuerCik: "0000723125", symbol: "MU", displayName: "Micron" },
  { issuerCik: "0000050863", symbol: "INTC", displayName: "Intel" },
];

export class SecEdgarFilingProvider implements InsiderTradeFilingProvider {
  private readonly fetcher: typeof fetch;
  private readonly issuers: readonly InsiderTradeRadarIssuer[];
  private readonly maxFilingsPerIssuer: number;
  private readonly requestDelayMs: number;
  private readonly userAgent: string;

  constructor(options: SecEdgarFilingProviderOptions = {}) {
    this.fetcher = options.fetch ?? fetch;
    this.issuers = options.issuers ?? defaultSecEdgarIssuers;
    this.maxFilingsPerIssuer = options.maxFilingsPerIssuer ?? 3;
    this.requestDelayMs = options.requestDelayMs ?? 125;
    this.userAgent =
      options.userAgent ??
      "PeakDetective/0.1 contact@peak-detective.local";
  }

  async listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]> {
    const filings: InsiderTradeOwnershipXmlFiling[] = [];

    for (const issuer of this.issuers) {
      const submissions = await this.fetchCompanySubmissions(
        `https://data.sec.gov/submissions/CIK${toTenDigitCik(issuer.issuerCik)}.json`,
      );
      const candidates = readRecentOwnershipCandidates(
        submissions,
        issuer,
        this.maxFilingsPerIssuer,
      );

      for (const candidate of candidates) {
        await this.delay();
        const ownershipXml = await this.fetchOptionalText(candidate.sourceUrl);
        if (ownershipXml === null) {
          continue;
        }

        filings.push({
          source: "sec-edgar",
          accessionNumber: candidate.accessionNumber,
          sourceUrl: candidate.sourceUrl,
          filedAt: candidate.filedAt,
          receivedAt: candidate.receivedAt,
          sourceHash: hashOwnershipXml(ownershipXml),
          ownershipXml,
        });
      }

      await this.delay();
    }

    return filings;
  }

  private async fetchCompanySubmissions(url: string): Promise<SecCompanySubmissionsResponse> {
    const response = await this.fetcher(url, {
      headers: this.headersFor(),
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

  private async fetchText(url: string): Promise<string> {
    const response = await this.fetcher(url, {
      headers: this.headersFor(),
    });

    if (!response.ok) {
      throw new Error(`SEC EDGAR filing request failed: ${response.status} ${url}`);
    }

    return response.text();
  }

  private async fetchOptionalText(url: string): Promise<string | null> {
    try {
      return await this.fetchText(url);
    } catch {
      return null;
    }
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
