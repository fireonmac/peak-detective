import { createHash } from "node:crypto";
import { mixedSecForm4OwnershipXmlFixture } from "./sec-form-4-fixtures.ts";
import { z } from "zod";

export const insiderTradeOwnershipXmlFilingSchema = z.object({
  source: z.string(),
  accessionNumber: z.string(),
  sourceUrl: z.string(),
  filedAt: z.date(),
  receivedAt: z.date(),
  sourceHash: z.string(),
  ownershipXml: z.string(),
});
export type InsiderTradeOwnershipXmlFiling = z.infer<typeof insiderTradeOwnershipXmlFilingSchema>;

export interface InsiderTradeFilingProvider {
  listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]>;
}

export interface InsiderTradeFilingProviderRunMetadata {
  source: string;
  issuerCount: number;
  requestCount: number;
  providerFailureCount: number;
  skippedFilingCount: number;
  failures: readonly InsiderTradeFilingProviderFailure[];
}

export type InsiderTradeFilingProviderFailure =
  | {
      stage: "issuer";
      issuerCik: string;
      issuerSymbol: string;
      reason: string;
      message: string;
    }
  | {
      stage: "filing";
      accessionNumber: string;
      sourceUrl: string;
      reason: string;
      message: string;
    };

export interface InsiderTradeFilingProviderWithRunMetadata extends InsiderTradeFilingProvider {
  getLastRunMetadata(): InsiderTradeFilingProviderRunMetadata | null;
}

export class FixtureInsiderTradeFilingProvider implements InsiderTradeFilingProvider {
  constructor(
    private readonly filings: readonly Omit<InsiderTradeOwnershipXmlFiling, "sourceHash">[] =
      defaultInsiderTradeOwnershipXmlFilings,
  ) {}

  async listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]> {
    return this.filings.map((filing) => ({
      ...filing,
      sourceHash: hashOwnershipXml(filing.ownershipXml),
    }));
  }
}

export const defaultInsiderTradeOwnershipXmlFilings: readonly Omit<
  InsiderTradeOwnershipXmlFiling,
  "sourceHash"
>[] = [
  {
    source: "sec-edgar-fixture",
    accessionNumber: "0001045810-26-000123",
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
    filedAt: new Date("2026-06-22T00:00:00.000Z"),
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    ownershipXml: mixedSecForm4OwnershipXmlFixture,
  },
];

export function hashOwnershipXml(value: string): string {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}
