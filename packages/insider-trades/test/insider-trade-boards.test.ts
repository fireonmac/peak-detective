import { expect, test } from "vitest";
import {
  defaultSecEdgarIssuers,
  insiderTradeBoardThemes,
  insiderTradeSecIssuers,
} from "../src/index.ts";

test("default SEC issuers cover every SEC board issuer", () => {
  const boardSecCiks = insiderTradeBoardThemes
    .filter((theme) => theme.source === "sec")
    .flatMap((theme) => theme.issuers.map((issuer) => issuer.issuerCik));

  expect(defaultSecEdgarIssuers.map((issuer) => issuer.issuerCik).sort()).toEqual(
    [...new Set(boardSecCiks)].sort(),
  );
  expect(insiderTradeSecIssuers).toHaveLength(14);
});
