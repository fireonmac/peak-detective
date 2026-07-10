import { expect, test } from "vitest";
import {
  createOpenDartElestockProviderClient,
} from "../src/index.ts";

const issuers = [
  { corpCode: "00126380", stockCode: "005930", displayName: "삼성전자" },
  { corpCode: "00164779", stockCode: "000660", displayName: "SK하이닉스" },
];

test("OpenDART elestock provider requests issuers sequentially", async () => {
  let activeRequests = 0;
  let maxActiveRequests = 0;
  const requestedCorpCodes: string[] = [];
  const provider = createOpenDartElestockProviderClient({
    apiKey: "test-key",
    fetch: async (url) => {
      activeRequests += 1;
      maxActiveRequests = Math.max(maxActiveRequests, activeRequests);
      requestedCorpCodes.push(new URL(String(url)).searchParams.get("corp_code") ?? "");
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      activeRequests -= 1;

      return jsonResponse({
        status: "000",
        message: "정상",
        list: [],
      });
    },
  });

  const result = await provider.fetchElestockReports({
    issuers,
    receivedAt: new Date("2026-07-10T00:00:00.000Z"),
    requestDelayMs: 0,
    requestTimeoutMs: 1000,
  });

  expect(result).toMatchObject({
    ok: true,
    requestCount: 2,
  });
  expect(maxActiveRequests).toBe(1);
  expect(requestedCorpCodes).toEqual(["00126380", "00164779"]);
});

test("OpenDART elestock provider reports partial issuer failures", async () => {
  const provider = createOpenDartElestockProviderClient({
    apiKey: "test-key",
    fetch: async (url) => {
      const corpCode = new URL(String(url)).searchParams.get("corp_code");

      if (corpCode === "00164779") {
        return jsonResponse({ status: "999", message: "차단" });
      }

      return jsonResponse({
        status: "000",
        message: "정상",
        list: [
          {
            rcept_no: "20260710000001",
            rcept_dt: "20260710",
            corp_code: corpCode,
            corp_name: "삼성전자",
            repror: "홍길동",
            isu_exctv_rgist_at: "등기임원",
            isu_exctv_ofcps: "대표이사",
            isu_main_shrholdr: "-",
            sp_stock_lmp_cnt: "10,000",
            sp_stock_lmp_irds_cnt: "-100",
            sp_stock_lmp_rate: "0.01",
            sp_stock_lmp_irds_rate: "-0.01",
          },
        ],
      });
    },
  });

  const result = await provider.fetchElestockReports({
    issuers,
    receivedAt: new Date("2026-07-10T00:00:00.000Z"),
    requestDelayMs: 0,
    requestTimeoutMs: 1000,
  });

  expect(result).toMatchObject({
    ok: true,
    requestCount: 2,
    reports: [{ receiptNumber: "20260710000001" }],
    failures: [
      {
        issuer: { stockCode: "000660" },
        reason: "provider_error",
      },
    ],
  });
});

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
    status,
  });
}
