import { expect, test } from "vitest";
import {
  PykrxInvestorFlowProviderClient,
  type PykrxInvestorFlowProviderClientOptions,
} from "../src/job-handlers/investor-flows/pykrx-provider.js";

test("pykrx provider runs investor flow sections sequentially", async () => {
  const calls: Array<{ activeAtStart: number; kind: string; label: string }> = [];
  let activeCalls = 0;
  const provider = new PykrxInvestorFlowProviderClient({
    pythonExecutable: "python-test",
    requestDelayMs: 0,
    timeoutMs: 10_000,
    execFile: fakeExecFile((env, callback) => {
      const activeAtStart = activeCalls;
      activeCalls += 1;
      calls.push({
        activeAtStart,
        kind: env.PEAK_INVESTOR_FLOW_SECTION_KIND ?? "",
        label: env.PEAK_INVESTOR_FLOW_SECTION_LABEL ?? "",
      });
      queueMicrotask(() => {
        activeCalls -= 1;
        callback(null, sectionStdout(env.PEAK_INVESTOR_FLOW_SECTION_KIND ?? "net_buy"), "");
      });
    }),
  });

  const result = await provider.fetchDailyMarketInvestorFlows({
    market: "KOSPI",
    from: new Date("2026-07-01T00:00:00.000Z"),
    to: new Date("2026-07-01T00:00:00.000Z"),
    receivedAt: new Date("2026-07-10T00:00:00.000Z"),
  });

  expect(result).toMatchObject({
    ok: true,
    requestCount: 3,
  });
  expect(calls.map((call) => call.kind)).toEqual(["net_buy", "buy", "sell"]);
  expect(calls.map((call) => call.label)).toEqual(["순매수", "매수", "매도"]);
  expect(calls.map((call) => call.activeAtStart)).toEqual([0, 0, 0]);
  expect(result.ok ? result.observations : []).toHaveLength(4);
});

test("pykrx provider records section failures with attempted request count", async () => {
  const provider = new PykrxInvestorFlowProviderClient({
    requestDelayMs: 0,
    timeoutMs: 10_000,
    execFile: fakeExecFile((env, callback) => {
      if (env.PEAK_INVESTOR_FLOW_SECTION_KIND === "buy") {
        callback(new Error("KRX throttled buy section"), "", "");
        return;
      }

      callback(null, sectionStdout(env.PEAK_INVESTOR_FLOW_SECTION_KIND ?? "net_buy"), "");
    }),
  });

  const result = await provider.fetchDailyMarketInvestorFlows({
    market: "KOSDAQ",
    from: new Date("2026-07-01T00:00:00.000Z"),
    to: new Date("2026-07-01T00:00:00.000Z"),
    receivedAt: new Date("2026-07-10T00:00:00.000Z"),
  });

  expect(result).toMatchObject({
    ok: false,
    reason: "pykrx_error",
    requestCount: 3,
  });
  expect(result.ok ? "" : result.message).toContain("buy:KRX throttled buy section");
});

function fakeExecFile(
  execute: (
    env: NodeJS.ProcessEnv,
    callback: (error: Error | null, stdout: string, stderr: string) => void,
  ) => void,
): PykrxInvestorFlowProviderClientOptions["execFile"] {
  return (((
    _file: string,
    _args: readonly string[],
    options: { env?: NodeJS.ProcessEnv },
    callback: (error: Error | null, stdout: string, stderr: string) => void,
  ) => {
    execute(options.env ?? {}, callback);
    return {} as ReturnType<NonNullable<PykrxInvestorFlowProviderClientOptions["execFile"]>>;
  }) as unknown) as PykrxInvestorFlowProviderClientOptions["execFile"];
}

function sectionStdout(kind: string): string {
  return [
    "__PEAK_DETECTIVE_JSON_START__",
    JSON.stringify({
      kind,
      rows: [
        {
          observedOn: "2026-07-01",
          columns: {
            "개인": "100",
            "외국인": "200",
            "기관합계": "300",
            "금융투자": "10",
            "보험": "20",
            "투신": "30",
            "사모": "40",
            "은행": "50",
            "기타금융": "60",
            "연기금": "400",
          },
        },
      ],
    }),
    "__PEAK_DETECTIVE_JSON_END__",
  ].join("\n");
}
