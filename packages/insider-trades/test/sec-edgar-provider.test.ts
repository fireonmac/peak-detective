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

test("SEC EDGAR provider builds ownership XML URLs from the issuer CIK", async () => {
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
    "https://www.sec.gov/Archives/edgar/data/1045810/000119903926000009/wk-form4_1782767219.xml",
  );
});

test("SEC EDGAR provider keeps agent-filed ownership forms under the issuer archive path", async () => {
  const requests: Array<{ headers: unknown; url: string }> = [];
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001652044", symbol: "GOOGL", displayName: "Alphabet" }],
    maxFilingsPerIssuer: 1,
    requestDelayMs: 0,
    fetch: async (url, init) => {
      requests.push({ headers: init?.headers, url: String(url) });

      if (String(url).includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: ["0001193125-26-296465"],
              acceptanceDateTime: ["2026-07-06T21:46:07.000Z"],
              filingDate: ["2026-07-06"],
              form: ["4"],
              primaryDocument: ["xslF345X06/ownership.xml"],
            },
          },
        });
      }

      return textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  await provider.listOwnershipXmlFilings();

  expect(requests[1]?.url).toBe(
    "https://www.sec.gov/Archives/edgar/data/1652044/000119312526296465/ownership.xml",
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
  expect(provider.getLastRunMetadata()).toMatchObject({
    source: "sec-edgar",
    issuerCount: 1,
    requestCount: 3,
    providerFailureCount: 0,
    skippedFilingCount: 1,
    failures: [
      {
        stage: "filing",
        accessionNumber: "0001199039-26-000009",
        reason: "filing_unavailable",
      },
    ],
  });
});

test("SEC EDGAR provider records submissions JSON failures per issuer", async () => {
  const provider = new SecEdgarFilingProvider({
    issuers: [
      { issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" },
      { issuerCik: "0000002488", symbol: "AMD", displayName: "AMD" },
    ],
    requestDelayMs: 0,
    fetch: async (url) => {
      const urlText = String(url);

      if (urlText.includes("CIK0001045810")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: "0001045810-26-000123",
            },
          },
        });
      }

      if (urlText.includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: ["0000002488-26-000123"],
              acceptanceDateTime: ["2026-06-22T03:10:00.000Z"],
              filingDate: ["2026-06-22"],
              form: ["4"],
              primaryDocument: ["ownership.xml"],
            },
          },
        });
      }

      return textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  const filings = await provider.listOwnershipXmlFilings();

  expect(filings).toHaveLength(1);
  expect(provider.getLastRunMetadata()).toMatchObject({
    source: "sec-edgar",
    issuerCount: 2,
    requestCount: 3,
    providerFailureCount: 1,
    skippedFilingCount: 0,
    failures: [
      {
        stage: "issuer",
        issuerSymbol: "NVDA",
        reason: "provider_error",
      },
    ],
  });
});

test("SEC EDGAR provider passes AbortSignal to timed out requests", async () => {
  let aborted = false;
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    requestDelayMs: 0,
    requestTimeoutMs: 1,
    fetch: async (_url, init) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborted = true;
          reject(new Error("aborted"));
        });
      }),
  });

  const filings = await provider.listOwnershipXmlFilings();

  expect(filings).toHaveLength(0);
  expect(aborted).toBe(true);
  expect(provider.getLastRunMetadata()).toMatchObject({
    providerFailureCount: 1,
    failures: [
      {
        stage: "issuer",
        issuerSymbol: "NVDA",
        reason: "provider_error",
      },
    ],
  });
});

test("SEC EDGAR provider requests issuers sequentially", async () => {
  let activeRequests = 0;
  let maxActiveRequests = 0;
  const provider = new SecEdgarFilingProvider({
    issuers: [
      { issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" },
      { issuerCik: "0000002488", symbol: "AMD", displayName: "AMD" },
    ],
    requestDelayMs: 0,
    fetch: async (url) => {
      activeRequests += 1;
      maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      activeRequests -= 1;

      if (String(url).includes("/submissions/")) {
        return jsonResponse({
          filings: {
            recent: {
              accessionNumber: [],
            },
          },
        });
      }

      return textResponse(mixedSecForm4OwnershipXmlFixture);
    },
  });

  await provider.listOwnershipXmlFilings();

  expect(maxActiveRequests).toBe(1);
  expect(provider.getLastRunMetadata()).toMatchObject({
    issuerCount: 2,
    requestCount: 2,
    providerFailureCount: 0,
  });
});

test("SEC EDGAR provider records all-failed issuer runs", async () => {
  const provider = new SecEdgarFilingProvider({
    issuers: [{ issuerCik: "0001045810", symbol: "NVDA", displayName: "NVIDIA" }],
    requestDelayMs: 0,
    fetch: async () =>
      jsonResponse({
        filings: {
          recent: {
            accessionNumber: "0001045810-26-000123",
          },
        },
      }),
  });

  const filings = await provider.listOwnershipXmlFilings();

  expect(filings).toHaveLength(0);
  expect(provider.getLastRunMetadata()).toMatchObject({
    requestCount: 1,
    providerFailureCount: 1,
  });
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
