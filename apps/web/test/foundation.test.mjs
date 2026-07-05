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
  expect(homePage).toMatch(/내부자 매수·매도 전광판/);
  expect(homePage).toMatch(/boardColumns/);
  expect(homePage).toMatch(/SecEdgarFilingProvider/);
  expect(homePage).toMatch(/createOpenDartElestockBoardService/);
  expect(homePage).toMatch(/createInsiderSaleBoardService/);
  expect(homePage).not.toMatch(/PageShell/);
  expect(homePage).not.toMatch(/publicSignalCandidates/);
  expect(homePage).not.toMatch(/MarginCallPressureBoard/);
  expect(homePage).not.toMatch(/InvestorFlowBoard/);
  expect(homePage).not.toMatch(/KOSPI 시장 압력 지도/);
  expect(homePage).not.toMatch(/\/api\/margin-supply-map/);
  expect(homePage).not.toMatch(/\/api\/investor-flow-map/);
  expect(homePage).not.toMatch(/createMarketBaselineBoardService/);
  expect(homePage).not.toMatch(/DrizzleIndicatorObservationRepository/);
  expect(homePage).not.toMatch(/@peak-detective\/jobs/);
  expect(homePage).not.toMatch(/FixtureMarketBaselineProviderClient/);
  expect(homePage).not.toMatch(/normalizeTwelveDataQuote/);
  expect(packageJson.dependencies.recharts).toBe("3.8.0");
});
