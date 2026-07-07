import {
  FixtureInsiderTradeFilingProvider,
  createInsiderSaleBoardService,
  createOpenDartElestockBoardService,
} from "@peak-detective/insider-trades";
import { toDartIssuer, type ThemeTab } from "./config.ts";

const openDartFixtureObservedAt = "2026-07-05T00:00:00.000Z";

const openDartFixtureItemsByCorpCode = new Map([
  [
    "00126380",
    {
      rcept_no: "20260705000001",
      rcept_dt: "20260704",
      corp_code: "00126380",
      corp_name: "삼성전자",
      repror: "홍길동",
      isu_exctv_rgist_at: "등기임원",
      isu_exctv_ofcps: "대표이사",
      isu_main_shrholdr: "-",
      sp_stock_lmp_cnt: "10,000",
      sp_stock_lmp_irds_cnt: "-1,200",
      sp_stock_lmp_rate: "0.01",
      sp_stock_lmp_irds_rate: "-0.01",
    },
  ],
  [
    "00164779",
    {
      rcept_no: "20260705000002",
      rcept_dt: "20260703",
      corp_code: "00164779",
      corp_name: "SK하이닉스",
      repror: "김하이닉",
      isu_exctv_rgist_at: "등기임원",
      isu_exctv_ofcps: "사장",
      isu_main_shrholdr: "-",
      sp_stock_lmp_cnt: "5,000",
      sp_stock_lmp_irds_cnt: "300",
      sp_stock_lmp_rate: "0.01",
      sp_stock_lmp_irds_rate: "0.01",
    },
  ],
]);

const openDartFixtureNow = () => new Date(openDartFixtureObservedAt);

export function createTestInsiderBoardService(theme: ThemeTab) {
  if (theme.source === "dart") {
    return createOpenDartElestockBoardService({
      apiKey: "test",
      fetch: openDartFixtureFetch,
      issuers: theme.issuers.map(toDartIssuer),
      now: openDartFixtureNow,
    });
  }

  return createInsiderSaleBoardService(new FixtureInsiderTradeFilingProvider());
}

async function openDartFixtureFetch(url: string | URL | Request): Promise<Response> {
  const corpCode = new URL(String(url)).searchParams.get("corp_code");
  const item = corpCode === null ? undefined : openDartFixtureItemsByCorpCode.get(corpCode);

  return new Response(
    JSON.stringify({
      status: "000",
      message: "정상",
      list: item === undefined ? [] : [item],
    }),
    {
      headers: { "content-type": "application/json" },
      status: 200,
    },
  );
}
