import type { InsiderSaleBoard } from "@peak-detective/insider-trades";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BoardTable } from "./insider-trades-board-table.tsx";

test("board table failed state does not name a specific provider", async () => {
  const html = renderToStaticMarkup(
    await BoardTable({
      activeIssuer: null,
      boardPromise: Promise.resolve(failedBoard()),
    }),
  );

  expect(html).toContain("데이터 조회 실패");
  expect(html).not.toContain("SEC 조회 실패");
  expect(html).not.toContain("OpenDART 조회 실패");
});

function failedBoard(): InsiderSaleBoard {
  return {
    id: "failed-board",
    status: "failed",
    statusLabel: "OpenDART 키 없음",
    observedAt: new Date("2026-07-05T00:00:00.000Z"),
    sourceLabel: "OpenDART 임원·주요주주 소유보고 · 확인 실패 · 투자 판단 아님",
    failureMessage: "Missing OpenDART API key",
    rows: [],
    summary: {
      displayedTransactions: 0,
      excludedReasons: [],
      excludedTransactions: 0,
      filingsScanned: 0,
      transactionsScanned: 0,
    },
  };
}
