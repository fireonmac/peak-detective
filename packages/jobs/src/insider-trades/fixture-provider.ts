import { createHash } from "node:crypto";
import { mixedSecForm4OwnershipXmlFixture } from "@peak-detective/insider-trades";

export interface InsiderTradeOwnershipXmlFiling {
  source: string;
  accessionNumber: string;
  sourceUrl: string;
  filedAt: Date;
  receivedAt: Date;
  sourceHash: string;
  ownershipXml: string;
}

export interface InsiderTradeFilingProvider {
  listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]>;
}

export class FixtureInsiderTradeFilingProvider implements InsiderTradeFilingProvider {
  constructor(
    private readonly filings: readonly Omit<InsiderTradeOwnershipXmlFiling, "sourceHash">[] =
      defaultInsiderTradeOwnershipXmlFilings,
  ) {}

  async listOwnershipXmlFilings(): Promise<InsiderTradeOwnershipXmlFiling[]> {
    return this.filings.map((filing) => ({
      ...filing,
      sourceHash: `sha256:${createHash("sha256").update(filing.ownershipXml).digest("hex")}`,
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
