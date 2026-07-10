import { execFile as nodeExecFile } from "node:child_process";
import {
  buildInvestorFlowObservationInputsFromPykrxPayload,
  type PykrxTradingValueSectionKind,
  type PykrxTradingValuePayload,
  pykrxTradingValueSectionSchema,
  pykrxTradingValuePayloadSchema,
} from "@peak-detective/investor-flows";
import { runSequentialTasks } from "@peak-detective/task-runner";
import type {
  InvestorFlowProviderClient,
  InvestorFlowProviderQuery,
  InvestorFlowProviderResult,
} from "./ingest-investor-flows.js";

type ChildProcessExecFile = typeof nodeExecFile;

const jsonStart = "__PEAK_DETECTIVE_JSON_START__";
const jsonEnd = "__PEAK_DETECTIVE_JSON_END__";

interface PykrxSection {
  label: string;
  kind: PykrxTradingValueSectionKind;
}

const pykrxSections: readonly PykrxSection[] = [
  { label: "순매수", kind: "net_buy" },
  { label: "매수", kind: "buy" },
  { label: "매도", kind: "sell" },
];

export interface PykrxInvestorFlowProviderClientOptions {
  pythonExecutable?: string;
  timeoutMs?: number;
  requestDelayMs?: number;
  execFile?: ChildProcessExecFile;
}

export class PykrxInvestorFlowProviderClient implements InvestorFlowProviderClient {
  private readonly pythonExecutable: string;
  private readonly timeoutMs: number;
  private readonly requestDelayMs: number;
  private readonly execFile: ChildProcessExecFile;

  constructor(options: PykrxInvestorFlowProviderClientOptions = {}) {
    this.pythonExecutable =
      options.pythonExecutable ?? process.env.PYKRX_PYTHON ?? "python3";
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.requestDelayMs = options.requestDelayMs ?? 1_000;
    this.execFile = options.execFile ?? nodeExecFile;
  }

  async fetchDailyMarketInvestorFlows(
    query: InvestorFlowProviderQuery,
  ): Promise<InvestorFlowProviderResult> {
    const sectionRun = await runSequentialTasks({
      items: pykrxSections,
      delayMs: this.requestDelayMs,
      timeoutMs: this.timeoutMs,
      execute: async (section, context) => this.fetchSection(query, section, context.signal),
    });
    const failedSections = sectionRun.results.filter((result) => !result.ok);

    if (failedSections.length > 0) {
      return {
        ok: false,
        reason: "pykrx_error",
        message: failedSections
          .map((result) => `${result.item.kind}:${result.error.message}`)
          .join(", "),
        requestCount: sectionRun.attemptedCount,
      };
    }

    const sections = sectionRun.results
      .filter((result): result is Extract<typeof result, { ok: true }> => result.ok)
      .map((result) => result.value);
    const payload = pykrxTradingValuePayloadSchema.parse({
      market: query.market,
      receivedAt: query.receivedAt.toISOString(),
      sourceUrl: "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
      sections,
    });

    return {
      ok: true,
      observations: buildInvestorFlowObservationInputsFromPykrxPayload(payload),
      requestCount: sectionRun.attemptedCount,
    };
  }

  private async fetchSection(
    query: InvestorFlowProviderQuery,
    section: PykrxSection,
    signal: AbortSignal,
  ): Promise<PykrxTradingValuePayload["sections"][number]> {
    const { stdout } = await new Promise<{ stdout: string | Buffer; stderr: string | Buffer }>((resolve, reject) => {
      this.execFile(
        this.pythonExecutable,
        ["-c", pykrxScript()],
        {
          env: {
            ...process.env,
            PEAK_INVESTOR_FLOW_FROM: compactDate(query.from),
            PEAK_INVESTOR_FLOW_TO: compactDate(query.to),
            PEAK_INVESTOR_FLOW_MARKET: query.market,
            PEAK_INVESTOR_FLOW_SECTION_LABEL: section.label,
            PEAK_INVESTOR_FLOW_SECTION_KIND: section.kind,
          },
          signal,
          timeout: this.timeoutMs,
          maxBuffer: 1024 * 1024 * 8,
        },
        (error, stdout, stderr) => {
          if (error !== null) {
            reject(error);
            return;
          }

          resolve({ stdout, stderr });
        },
      );
    });

    return pykrxTradingValueSectionSchema.parse(parseMarkedJson(String(stdout)));
  }
}

function compactDate(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

function parseMarkedJson(stdout: string): unknown {
  const start = stdout.indexOf(jsonStart);
  const end = stdout.indexOf(jsonEnd);

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("pykrx output did not include a marked JSON payload");
  }

  const jsonText = stdout.slice(start + jsonStart.length, end).trim();
  return JSON.parse(jsonText);
}

function pykrxScript(): string {
  return String.raw`
import json
import os
from pykrx import stock

fromdate = os.environ["PEAK_INVESTOR_FLOW_FROM"]
todate = os.environ["PEAK_INVESTOR_FLOW_TO"]
market = os.environ["PEAK_INVESTOR_FLOW_MARKET"]
label = os.environ["PEAK_INVESTOR_FLOW_SECTION_LABEL"]
kind = os.environ["PEAK_INVESTOR_FLOW_SECTION_KIND"]

df = stock.get_market_trading_value_by_date(
    fromdate,
    todate,
    market,
    on=label,
    detail=True,
)
rows = []
for observed_on, row in df.iterrows():
    columns = {}
    for column, value in row.items():
        if value is None:
            continue
        columns[str(column)] = str(int(value))
    rows.append({
        "observedOn": observed_on.strftime("%Y-%m-%d"),
        "columns": columns,
    })

payload = {"kind": kind, "rows": rows}

print("${jsonStart}")
print(json.dumps(payload, ensure_ascii=False))
print("${jsonEnd}")
`;
}
