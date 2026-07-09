import {
  buildInvestorFlowObservationInputsFromPykrxPayload,
  type PykrxTradingValuePayload,
} from "@peak-detective/investor-flows";
import type {
  InvestorFlowProviderClient,
  InvestorFlowProviderQuery,
  InvestorFlowProviderResult,
} from "./ingest-investor-flows.js";

export class FixtureInvestorFlowProviderClient implements InvestorFlowProviderClient {
  constructor(private readonly payload?: Partial<PykrxTradingValuePayload>) {}

  async fetchDailyMarketInvestorFlows(
    query: InvestorFlowProviderQuery,
  ): Promise<InvestorFlowProviderResult> {
    const payload = {
      market: query.market,
      receivedAt: query.receivedAt,
      sourceUrl: `fixture://investor-flows/${query.market.toLowerCase()}`,
      sections: defaultSections(),
      ...this.payload,
    } satisfies PykrxTradingValuePayload;

    return {
      ok: true,
      observations: buildInvestorFlowObservationInputsFromPykrxPayload(payload),
      requestCount: 0,
    };
  }
}

function defaultSections(): PykrxTradingValuePayload["sections"] {
  return [
    {
      kind: "net_buy",
      rows: [
        {
          observedOn: "2026-07-01",
          columns: {
            금융투자: "100",
            보험: "10",
            투신: "-30",
            사모: "20",
            은행: "0",
            기타금융: "5",
            연기금: "70",
            개인: "1000",
            외국인: "-1200",
          },
        },
        {
          observedOn: "2026-07-02",
          columns: {
            금융투자: "-50",
            보험: "5",
            투신: "40",
            사모: "-10",
            은행: "1",
            기타금융: "2",
            연기금: "80",
            개인: "-900",
            외국인: "700",
          },
        },
      ],
    },
    {
      kind: "buy",
      rows: [
        {
          observedOn: "2026-07-01",
          columns: {
            금융투자: "1000",
            보험: "200",
            투신: "300",
            사모: "400",
            은행: "50",
            기타금융: "60",
            연기금: "700",
            개인: "10000",
            외국인: "20000",
          },
        },
        {
          observedOn: "2026-07-02",
          columns: {
            금융투자: "900",
            보험: "210",
            투신: "320",
            사모: "390",
            은행: "51",
            기타금융: "62",
            연기금: "780",
            개인: "9000",
            외국인: "21000",
          },
        },
      ],
    },
    {
      kind: "sell",
      rows: [
        {
          observedOn: "2026-07-01",
          columns: {
            금융투자: "900",
            보험: "190",
            투신: "330",
            사모: "380",
            은행: "50",
            기타금융: "55",
            연기금: "630",
            개인: "9000",
            외국인: "21200",
          },
        },
        {
          observedOn: "2026-07-02",
          columns: {
            금융투자: "950",
            보험: "205",
            투신: "280",
            사모: "400",
            은행: "50",
            기타금융: "60",
            연기금: "700",
            개인: "9900",
            외국인: "20300",
          },
        },
      ],
    },
  ];
}
