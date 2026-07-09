import { expect, test } from "vitest";
import { parseFreeSisGridText } from "../src/job-handlers/margin-supply/freesis-grid-text.js";

test("parseFreeSisGridText extracts stock funds rows from copied FreeSIS grid text", () => {
  const rows = parseFreeSisGridText(
    `
    구 분
    투자자예탁금
    장내파생상품 거래 예수금
    대고객 RP 매도잔고
    위탁매매 미수금
    위탁매매 미수금 대비 실제 반대매매금액
    미수금 대비 반대매매비중(%)
    2026/06/25
    126,992,350
    56,857,833
    110,507,003
    2,068,789
    47,653
    3.5
    `,
    "stock-funds",
  );

  expect(rows).toEqual([
    [
      "2026/06/25",
      "126,992,350",
      "56,857,833",
      "110,507,003",
      "2,068,789",
      "47,653",
      "3.5",
    ],
  ]);
});

test("parseFreeSisGridText extracts credit balance rows from copied FreeSIS grid text", () => {
  const rows = parseFreeSisGridText(
    `
    구 분
    신용거래융자 전체
    신용거래융자 유가증권
    신용거래융자 코스닥
    예탁증권담보융자 전체
    예탁증권담보융자 유가증권
    예탁증권담보융자 코스닥
    신용거래대주
    신용공여 전체
    2026/06/25
    38,048,381
    29,389,386
    8,658,995
    31,651
    28,151
    3,500
    -
    26,162,923
    `,
    "credit-balance",
  );

  expect(rows).toEqual([
    [
      "2026/06/25",
      "38,048,381",
      "29,389,386",
      "8,658,995",
      "31,651",
      "28,151",
      "3,500",
      "-",
      "26,162,923",
    ],
  ]);
});

test("parseFreeSisGridText deduplicates repeated window rows and sorts by date", () => {
  const rows = parseFreeSisGridText(
    `
    2026/06/25
    126,992,350
    56,857,833
    110,507,003
    2,068,789
    47,653
    3.5
    2026/06/24
    126,683,834
    56,709,550
    110,462,868
    2,033,126
    68,228
    3.4
    2026/06/25
    127,000,000
    56,857,833
    110,507,003
    2,068,789
    47,653
    3.5
    `,
    "stock-funds",
  );

  expect(rows.map((row) => row[0])).toEqual(["2026/06/24", "2026/06/25"]);
  expect(rows[1][1]).toBe("127,000,000");
});
