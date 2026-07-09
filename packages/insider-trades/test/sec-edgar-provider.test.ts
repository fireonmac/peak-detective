import { expect, test } from "vitest";
import {
  SecEdgarFilingProvider,
  mixedSecForm4OwnershipXmlFixture,
} from "../src/index.ts";

test("SEC EDGAR provider reads recent Form 4 ownership XML filings", async () => {
  const requests: Array<{ headers: unknown; url: string }> = [];
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    maxFilingsPerIssuer: 1,
    requestDelayMs: 0,
    userAgent: "PeakDetectiveTest/0.1 test@example.com",
    fetch: async (url, init) => {
      requests.push({ headers: init?.headers, url: String(url) });

      if (String(url).includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: ["0001045810-26-000123", "0001045810-26-000124"],
              acceptanceDateTime: ["2026-06-22T03:10:00.000Z", "2026-06-20T03:10:00.000Z"],
              filingDate: ["2026-06-22", "2026-06-20"],
              form: ["4", "8-K"],
              primaryDocument: ["ownership.xml", "report.htm"],
            },
          },
        });
      }

      return textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  const filings = await provider.listOwnershipXmlFilings();

  expect(filings).toHaveLength(1);
  expect(filings[0]).toMatchObject({
    source: "sec-edgar",
    accessionNumber: "0001045810-26-000123",
    sourceUrl:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000123/ownership.xml",
  });
  expect(filings[0]?.sourceHash).toMatch(/^sha256:/);
  expect(requests[0]?.headers).toMatchObject({
    "User-Agent": "PeakDetectiveTest/0.1 test@example.com",
  });
});

test("SEC EDGAR provider builds ownership XML URLs from the filing accession CIK", async () => {
  const requests: Array<{ headers: unknown; url: string }> = [];
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    maxFilingsPerIssuer: 1,
    requestDelayMs: 0,
    fetch: async (url, init) => {
      requests.push({ headers: init?.headers, url: String(url) });

      if (String(url).includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: ["0001199039-26-000009"],
              acceptanceDateTime: ["2026-06-29T20:20:00.000Z"],
              filingDate: ["2026-06-29"],
              form: ["4"],
              primaryDocument: ["xslF345X06/wk-form4_1782767219.xml"],
            },
          },
        });
      }

      return textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  await provider.listOwnershipXmlFilings();

  expect(requests[1]?.url).toBe(
    "https://www.sec.gov/Archives/edgar/data/1199039/000119903926000009/wk-form4_1782767219.xml",
  );
});

test("SEC EDGAR provider skips unavailable ownership XML files", async () => {
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    maxFilingsPerIssuer: 2,
    requestDelayMs: 0,
    fetch: async (url) => {
      const urlText = String(url);

      if (urlText.includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: ["0001199039-26-000009", "0001045810-26-000123"],
              acceptanceDateTime: ["2026-06-29T20:20:00.000Z", "2026-06-22T03:10:00.000Z"],
              filingDate: ["2026-06-29", "2026-06-22"],
              form: ["4", "4"],
              primaryDocument: [
                "xslF345X06/missing.xml",
                "xslF345X06/wk-form4_1782767219.xml",
              ],
            },
          },
        });
      }

      return urlText.endsWith("/missing.xml")
        ? textResponse("<Error />", 404)
        : textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  const filings = await provider.listOwnershipXmlFilings();

  expect(filings).toHaveLength(1);
  expect(filings[0]?.accessionNumber).toBe("0001045810-26-000123");
});

test("SEC EDGAR provider rejects submissions JSON that does not match schema", async () => {
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    requestDelayMs: 0,
    fetch: async () => jsonResponse({
      filings: {
        recent: {
          accessionNumber: "0001045810-26-000123",
        },
      },
    }),
  });

  await expect(provider.listOwnershipXmlFilings()).rejects.toThrow(
    "SEC EDGAR submissions JSON did not match schema",
  );
});

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
    status: 200,
  });
}

function textResponse(value: string, status = 200): Response {
  return new Response(value, {
    headers: { "content-type": "application/xml" },
    status,
  });
}
