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
const ownershipBoard = await readFile(
  new URL("../src/app/ownership-board.tsx", import.meta.url),
  "utf8",
);
const ownershipBoardData = await readFile(
  new URL("../src/app/ownership-board-data.ts", import.meta.url),
  "utf8",
);
const homeSurface = `${homePage}\n${insiderTradesPage}\n${ownershipBoard}\n${ownershipBoardData}`;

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
  expect(insiderTradesPage).toMatch(/InsiderOwnershipBoard/);
  expect(ownershipBoard).toMatch(/boardColumns/);
  expect(ownershipBoardData).toMatch(/SecEdgarFilingProvider/);
  expect(ownershipBoardData).toMatch(/createOpenDartElestockBoardService/);
  expect(ownershipBoardData).toMatch(/createInsiderSaleBoardService/);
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
