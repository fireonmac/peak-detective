import { expect, test } from "vitest";
import { buildInvestorFlowObservationInputsFromPykrxPayload } from "../src/index.ts";

test("builds daily investor flow observations and derives institution total", () => {
  const observations = buildInvestorFlowObservationInputsFromPykrxPayload({
    market: "KOSPI",
    sourceUrl: "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
    receivedAt: new Date("2026-07-09T01:00:00.000Z"),
    sections: [
      {
        kind: "net_buy",
        rows: [
          {
            observedOn: "2026-07-01",
            columns: {
              금융투자: "10",
              보험: "20",
              투신: "30",
              사모: "40",
              은행: "50",
              기타금융: "60",
              연기금: "70",
              개인: "1000",
              외국인: "-2000",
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
              금융투자: "100",
              보험: "200",
              투신: "300",
              사모: "400",
              은행: "500",
              기타금융: "600",
              연기금: "700",
              개인: "10000",
              외국인: "20000",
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
              금융투자: "90",
              보험: "180",
              투신: "270",
              사모: "360",
              은행: "450",
              기타금융: "540",
              연기금: "630",
              개인: "9000",
              외국인: "22000",
            },
          },
        ],
      },
    ],
  });

  expect(observations).toHaveLength(4);
  expect(observations.find((observation) => observation.investorType === "individual")).toMatchObject({
    buyAmountKrw: "10000",
    sellAmountKrw: "9000",
    netBuyAmountKrw: "1000",
  });
  expect(observations.find((observation) => observation.investorType === "foreign")).toMatchObject({
    buyAmountKrw: "20000",
    sellAmountKrw: "22000",
    netBuyAmountKrw: "-2000",
  });
  expect(observations.find((observation) => observation.investorType === "pension")).toMatchObject({
    buyAmountKrw: "700",
    sellAmountKrw: "630",
    netBuyAmountKrw: "70",
  });
  expect(observations.find((observation) => observation.investorType === "institution_total")).toMatchObject({
    buyAmountKrw: "2800",
    sellAmountKrw: "2520",
    netBuyAmountKrw: "280",
  });
});
