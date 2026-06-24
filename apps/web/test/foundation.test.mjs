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

test("home page reads market baselines through the application service boundary", () => {
  expect(homePage).toMatch(/createMarketBaselineBoardService/);
  expect(homePage).toMatch(/DrizzleIndicatorObservationRepository/);
  expect(homePage).not.toMatch(/@peak-detective\/jobs/);
  expect(homePage).not.toMatch(/FixtureMarketBaselineProviderClient/);
  expect(homePage).not.toMatch(/normalizeTwelveDataQuote/);
});
