import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  FreeSisHttpMarginSupplyProvider,
  FreeSisRowsFileMarginSupplyProvider,
  FreeSisTextFilesMarginSupplyProvider,
} from "../src/job-handlers/margin-supply/freesis-file-provider.js";

const fixturesDir = fileURLToPath(new URL("../fixtures/", import.meta.url));

test("FreeSisRowsFileMarginSupplyProvider reads extracted FreeSIS rows", async () => {
  const provider = new FreeSisRowsFileMarginSupplyProvider(
    resolve(fixturesDir, "freesis-margin-supply.sample.json"),
  );

  const result = await provider.fetchLeveragePoints({
    market: "KOSPI",
    receivedAt: new Date("2026-06-26T00:00:00.000Z"),
  });

  expect(result.source.status).toBe("live");
  expect(result.points).toHaveLength(2);
  expect(result.points.at(-1)).toMatchObject({
    observedAt: "2026-06-25",
    creditBalanceBillionKrw: 29389.386,
    receivableBalanceBillionKrw: 2068.789,
    forcedSaleAmountBillionKrw: 47.653,
  });
});

test("FreeSisTextFilesMarginSupplyProvider reads copied FreeSIS grid text", async () => {
  const provider = new FreeSisTextFilesMarginSupplyProvider(
    resolve(fixturesDir, "freesis-stock-funds-grid.sample.txt"),
    resolve(fixturesDir, "freesis-credit-balance-grid.sample.txt"),
  );

  const result = await provider.fetchLeveragePoints({
    market: "KOSPI",
    receivedAt: new Date("2026-06-26T00:00:00.000Z"),
  });

  expect(result.source.provider).toBe("kofia-freesis-text-file");
  expect(result.points).toHaveLength(2);
  expect(result.points.at(-1)).toMatchObject({
    observedAt: "2026-06-25",
    creditBalanceBillionKrw: 29389.386,
    receivableBalanceBillionKrw: 2068.789,
    forcedSaleAmountBillionKrw: 47.653,
  });
});

test("FreeSisHttpMarginSupplyProvider converts FreeSIS won values into normalized leverage points", async () => {
  const provider = new FreeSisHttpMarginSupplyProvider({
    fetchImpl: async (input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        dmSearch?: {
          OBJ_NM?: string;
        };
      };

      if (String(input).endsWith("/meta/getSrvData.do")) {
        return jsonResponse({
          dsLatestDate: [{ TMPV1: "RD", TMPV2: "20260625" }],
        });
      }

      if (body.dmSearch?.OBJ_NM === "STATSCU0100000060BO") {
        return jsonResponse({
          ds1: [
            {
              TMPV1: "20260625",
              TMPV2: 126_992_350_000_000,
              TMPV3: 56_857_833_000_000,
              TMPV4: 110_507_003_000_000,
              TMPV5: 2_068_789_000_000,
              TMPV6: 47_653_000_000,
              TMPV7: 3.5,
            },
          ],
        });
      }

      return jsonResponse({
        ds1: [
          {
            TMPV1: "20260625",
            TMPV2: 38_048_381_000_000,
            TMPV3: 29_389_386_000_000,
            TMPV4: 8_658_995_000_000,
            TMPV5: 31_651_000_000,
            TMPV6: 28_151_000_000,
            TMPV7: 3_500_000_000,
            TMPV8: 0,
            TMPV9: 26_162_923_000_000,
          },
        ],
      });
    },
  });

  const result = await provider.fetchLeveragePoints({
    market: "KOSPI",
    receivedAt: new Date("2026-06-26T00:00:00.000Z"),
  });

  expect(result.source.provider).toBe("kofia-freesis-http");
  expect(result.points).toEqual([
    {
      observedAt: "2026-06-25",
      creditBalanceBillionKrw: 29389.386,
      receivableBalanceBillionKrw: 2068.789,
      forcedSaleAmountBillionKrw: 47.653,
    },
  ]);
});

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    headers: {
      "content-type": "application/json",
    },
  });
}
