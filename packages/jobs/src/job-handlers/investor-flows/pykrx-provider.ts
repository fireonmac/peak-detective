import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  buildInvestorFlowObservationInputsFromPykrxPayload,
  pykrxTradingValuePayloadSchema,
} from "@peak-detective/investor-flows";
import type {
  InvestorFlowProviderClient,
  InvestorFlowProviderQuery,
  InvestorFlowProviderResult,
} from "./ingest-investor-flows.js";

const execFileAsync = promisify(execFile);
const jsonStart = "__PEAK_DETECTIVE_JSON_START__";
const jsonEnd = "__PEAK_DETECTIVE_JSON_END__";

export interface PykrxInvestorFlowProviderClientOptions {
  pythonExecutable?: string;
  timeoutMs?: number;
}

export class PykrxInvestorFlowProviderClient implements InvestorFlowProviderClient {
  private readonly pythonExecutable: string;
  private readonly timeoutMs: number;

  constructor(options: PykrxInvestorFlowProviderClientOptions = {}) {
    this.pythonExecutable =
      options.pythonExecutable ?? process.env.PYKRX_PYTHON ?? "python3";
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  async fetchDailyMarketInvestorFlows(
    query: InvestorFlowProviderQuery,
  ): Promise<InvestorFlowProviderResult> {
    try {
      const { stdout } = await execFileAsync(
        this.pythonExecutable,
        ["-c", pykrxScript()],
        {
          env: {
            ...process.env,
            PEAK_INVESTOR_FLOW_FROM: compactDate(query.from),
            PEAK_INVESTOR_FLOW_TO: compactDate(query.to),
            PEAK_INVESTOR_FLOW_MARKET: query.market,
            PEAK_INVESTOR_FLOW_RECEIVED_AT: query.receivedAt.toISOString(),
          },
          timeout: this.timeoutMs,
          maxBuffer: 1024 * 1024 * 8,
        },
      );
      const payload = pykrxTradingValuePayloadSchema.parse(parseMarkedJson(stdout));

      return {
        ok: true,
        observations: buildInvestorFlowObservationInputsFromPykrxPayload(payload),
        requestCount: 3,
      };
    } catch (error) {
      return {
        ok: false,
        reason: "pykrx_error",
        message: error instanceof Error ? error.message : "Unknown pykrx error",
        requestCount: 0,
      };
    }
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
received_at = os.environ["PEAK_INVESTOR_FLOW_RECEIVED_AT"]

sections = []
for label, kind in [("순매수", "net_buy"), ("매수", "buy"), ("매도", "sell")]:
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
    sections.append({"kind": kind, "rows": rows})

payload = {
    "market": market,
    "receivedAt": received_at,
    "sourceUrl": "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
    "sections": sections,
}

print("${jsonStart}")
print(json.dumps(payload, ensure_ascii=False))
print("${jsonEnd}")
`;
}
