import { readFile } from "node:fs/promises";
import * as ts from "typescript";
import { expect, test } from "vitest";

const packageJson = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const tsconfigSource = await readFile(
  new URL("../tsconfig.json", import.meta.url),
  "utf8",
);
const { config: tsconfig, error: tsconfigError } = ts.parseConfigFileTextToJson(
  "tsconfig.json",
  tsconfigSource,
);
const rootLayout = await readFile(
  new URL("../src/app/layout.tsx", import.meta.url),
  "utf8",
);
const homePage = await readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const insiderTradesPage = await readFile(
  new URL("../src/app/insider-trades/page.tsx", import.meta.url),
  "utf8",
);
const insiderTradesBoard = await readFile(
  new URL("../src/app/insider-trades/_components/insider-trades-board.tsx", import.meta.url),
  "utf8",
);
const insiderTradesBoardTable = await readFile(
  new URL("../src/app/insider-trades/_components/insider-trades-board-table.tsx", import.meta.url),
  "utf8",
);
const insiderTradesBoardData = await readFile(
  new URL("../src/app/insider-trades/_lib/data.ts", import.meta.url),
  "utf8",
);
const homeSurface = `${homePage}\n${insiderTradesPage}\n${insiderTradesBoard}\n${insiderTradesBoardTable}\n${insiderTradesBoardData}`;

test("web foundation keeps strict TypeScript and required project commands", () => {
  expect(tsconfigError).toBeUndefined();
  expect(tsconfig.compilerOptions.strict).toBe(true);
  for (const command of ["dev", "build", "lint", "typecheck", "test"]) {
    expect(typeof packageJson.scripts[command]).toBe("string");
  }
});

test("root layout remains a Korean Server Component", () => {
  expect(rootLayout).toMatch(/<html lang="ko"/);
  expect(rootLayout).not.toMatch(/^["']use client["'];/m);
});

test("home page keeps the public-source reset surface without domestic fixture loading", () => {
  expect(homePage).toMatch(/redirect/);
  expect(homePage).toMatch(/homeRedirectHref/);
  expect(insiderTradesPage).toMatch(/내부자 매수·매도 전광판/);
  expect(insiderTradesPage).toMatch(/InsiderTradesBoard/);
  expect(insiderTradesBoardTable).toMatch(/boardColumns/);
  expect(insiderTradesBoardData).not.toMatch(/createOpenDartElestockBoardService/);
  expect(insiderTradesBoardData).not.toMatch(/OPENDART_API_KEY/);
  expect(insiderTradesBoardData).toMatch(/createStoredInsiderSaleBoardService/);
  expect(insiderTradesBoardData).toMatch(/DrizzleInsiderTransactionRepository/);
  expect(insiderTradesBoardData).not.toMatch(/SecEdgarFilingProvider/);
  expect(insiderTradesBoardData).not.toMatch(/createInsiderSaleBoardService/);
  expect(homeSurface).not.toMatch(/PageShell/);
  expect(homeSurface).not.toMatch(/publicSignalCandidates/);
  expect(homeSurface).not.toMatch(/MarginCallPressureBoard/);
  expect(homeSurface).not.toMatch(/InvestorFlowBoard/);
  expect(homeSurface).not.toMatch(/KOSPI 시장 압력 지도/);
  expect(homeSurface).not.toMatch(/\/api\/margin-supply-map/);
  expect(homeSurface).not.toMatch(/\/api\/investor-flow-map/);
  expect(homeSurface).not.toMatch(/createMarketBaselineBoardService/);
  expect(homeSurface).not.toMatch(/DrizzleIndicatorObservationRepository/);
  expect(homeSurface).not.toMatch(/@peak-detective\/jobs/);
  expect(homeSurface).not.toMatch(/FixtureMarketBaselineProviderClient/);
  expect(homeSurface).not.toMatch(/normalizeTwelveDataQuote/);
  expect(packageJson.dependencies.recharts).toBe("3.8.0");
});
