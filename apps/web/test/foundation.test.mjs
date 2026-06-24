import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const packageJson = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);
const tsconfig = JSON.parse(
  await readFile(new URL("../tsconfig.json", import.meta.url), "utf8"),
);
const rootLayout = await readFile(
  new URL("../src/app/layout.tsx", import.meta.url),
  "utf8",
);

test("web foundation keeps strict TypeScript and required project commands", () => {
  assert.equal(tsconfig.compilerOptions.strict, true);
  for (const command of ["dev", "build", "lint", "typecheck", "test"]) {
    assert.equal(typeof packageJson.scripts[command], "string");
  }
});

test("root layout remains a Korean Server Component", () => {
  assert.match(rootLayout, /<html lang="ko"/);
  assert.doesNotMatch(rootLayout, /^["']use client["'];/m);
});
