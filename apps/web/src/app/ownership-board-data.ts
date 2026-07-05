import {
  FixtureInsiderTradeFilingProvider,
  SecEdgarFilingProvider,
  createInsiderSaleBoardService,
  createOpenDartElestockBoardService,
  type InsiderSaleBoard,
} from "@peak-detective/insider-trades";
import { toDartIssuer, type ThemeTab } from "./ownership-board-config.ts";

const insiderBoardCacheTtlMs = 15 * 60 * 1000;

const insiderBoardCache = new Map<
  string,
  {
    expiresAt: number;
    value: InsiderSaleBoard;
  }
>();

export async function getInsiderSaleBoard(theme: ThemeTab): Promise<InsiderSaleBoard> {
  if (process.env.NODE_ENV === "test") {
    if (theme.source === "dart") {
      return createOpenDartElestockBoardService({
        apiKey: "test",
        fetch: openDartFixtureFetch,
        issuers: theme.issuers.map(toDartIssuer),
        now: () => new Date("2026-07-05T00:00:00.000Z"),
      }).getInsiderSaleBoard();
    }

    return createInsiderSaleBoardService(new FixtureInsiderTradeFilingProvider()).getInsiderSaleBoard();
  }

  const now = Date.now();
  const cacheKey = boardCacheKey(theme);
  const cached = insiderBoardCache.get(cacheKey);
  if (cached !== undefined && cached.expiresAt > now) {
    return cached.value;
  }

  const service =
    theme.source === "dart"
      ? createOpenDartElestockBoardService({
          apiKey: process.env.OPENDART_API_KEY,
          issuers: theme.issuers.map(toDartIssuer),
          maxRows: 50,
        })
      : createInsiderSaleBoardService(
          new SecEdgarFilingProvider({
            issuers: theme.issuers,
            maxFilingsPerIssuer: 8,
            userAgent: process.env.SEC_USER_AGENT,
          }),
        );
  const value = await service.getInsiderSaleBoard();
  insiderBoardCache.set(cacheKey, {
    expiresAt: now + insiderBoardCacheTtlMs,
    value,
  });
  return value;
}

async function openDartFixtureFetch(url: string | URL | Request): Promise<Response> {
  const corpCode = new URL(String(url)).searchParams.get("corp_code");
  const isSamsung = corpCode === "00126380";

  return new Response(
    JSON.stringify({
      status: "000",
      message: "정상",
      list: [
        {
          rcept_no: isSamsung ? "20260705000001" : "20260705000002",
          rcept_dt: isSamsung ? "20260704" : "20260703",
          corp_code: corpCode,
          corp_name: isSamsung ? "삼성전자" : "SK하이닉스",
          repror: isSamsung ? "홍길동" : "김하이닉",
          isu_exctv_rgist_at: "등기임원",
          isu_exctv_ofcps: isSamsung ? "대표이사" : "사장",
          isu_main_shrholdr: "-",
          sp_stock_lmp_cnt: isSamsung ? "10,000" : "5,000",
          sp_stock_lmp_irds_cnt: isSamsung ? "-1,200" : "300",
          sp_stock_lmp_rate: "0.01",
          sp_stock_lmp_irds_rate: isSamsung ? "-0.01" : "0.01",
        },
      ],
    }),
    {
      headers: { "content-type": "application/json" },
      status: 200,
    },
  );
}

function boardCacheKey(theme: ThemeTab): string {
  return `${theme.id}:${theme.issuers.map((issuer) => issuer.symbol).join(",")}`;
}
