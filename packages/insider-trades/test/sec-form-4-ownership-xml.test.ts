import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { parseSecForm4OwnershipXml } from "../src/index.ts";

const fixture = await readFile(
  new URL("./fixtures/nvda-form4-mixed-ownership.xml", import.meta.url),
  "utf8",
);

test("parses SEC Form 4 ownership XML into issuer, owner, and transaction facts", () => {
  const result = parseSecForm4OwnershipXml(fixture, {
    accessionNumber: "0001045810-26-000123",
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
  });

  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(result.message);
  }

  expect(result.document).toMatchObject({
    accessionNumber: "0001045810-26-000123",
    documentType: "4",
    issuer: {
      cik: "0001045810",
      name: "NVIDIA CORP",
      tradingSymbol: "NVDA",
    },
    reportingOwners: [
      {
        cik: "0001771340",
        name: "Example Officer",
        relationship: {
          isOfficer: true,
          officerTitle: "Chief Example Officer",
        },
      },
    ],
    aff10b5One: true,
    footnotes: [
      {
        id: "F1",
        text: "Sale pursuant to a Rule 10b5-1 trading plan adopted on March 1, 2026.",
      },
    ],
  });
  expect(result.document.periodOfReport).toEqual(new Date("2026-06-21T00:00:00.000Z"));
});

test("classifies eligible sales, excluded transactions, and purchase evidence", () => {
  const result = parseSecForm4OwnershipXml(fixture, {
    accessionNumber: "0001045810-26-000123",
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
  });

  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(result.message);
  }

  expect(result.document.nonDerivativeTransactions).toHaveLength(4);
  expect(result.document.nonDerivativeTransactions[0]).toMatchObject({
    reportingOwnerCik: "0001771340",
    securityTitle: "Common Stock",
    transactionCode: "S",
    acquiredDisposedCode: "D",
    shares: "1200",
    pricePerShare: "145.25",
    postTransactionShares: "50000",
    directOrIndirectOwnership: "D",
    footnoteIds: ["F1"],
    footnoteTexts: [
      "Sale pursuant to a Rule 10b5-1 trading plan adopted on March 1, 2026.",
    ],
    plannedStatus: "yes",
    category: "eligible_sale",
    excludedReason: null,
  });
  expect(result.document.nonDerivativeTransactions[1]).toMatchObject({
    transactionCode: "F",
    category: "excluded",
    excludedReason: "tax_withholding",
    plannedStatus: "unknown",
  });
  expect(result.document.nonDerivativeTransactions[2]).toMatchObject({
    transactionCode: "P",
    acquiredDisposedCode: "A",
    category: "purchase_evidence",
    directOrIndirectOwnership: "I",
  });
  expect(result.document.nonDerivativeTransactions[3]).toMatchObject({
    transactionCode: "M",
    category: "excluded",
    excludedReason: "option_exercise",
  });
});

test("rejects unsupported ownership document types", () => {
  const result = parseSecForm4OwnershipXml(
    fixture.replace("<documentType>4</documentType>", "<documentType>3</documentType>"),
    {
      accessionNumber: "0001045810-26-000123",
      receivedAt: new Date("2026-06-22T03:10:00.000Z"),
      sourceUrl:
        "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
    },
  );

  expect(result).toMatchObject({
    ok: false,
    reason: "unsupported_document_type",
  });
});

test("rejects malformed XML before reading ownership fields", () => {
  const result = parseSecForm4OwnershipXml("<ownershipDocument><documentType>4</documentType>", {
    accessionNumber: "0001045810-26-000123",
    receivedAt: new Date("2026-06-22T03:10:00.000Z"),
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
  });

  expect(result).toMatchObject({
    ok: false,
    reason: "invalid_xml",
  });
});
