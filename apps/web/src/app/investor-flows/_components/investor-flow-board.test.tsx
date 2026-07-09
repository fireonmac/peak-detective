import { renderToReadableStream } from "react-dom/server";
import { expect, test } from "vitest";
import type { InvestorFlowBoard as InvestorFlowBoardModel } from "../_lib/data.ts";
import { InvestorFlowBoard } from "./investor-flow-board.tsx";

test("investor flow board renders KOSPI and KOSDAQ market links", async () => {
  const html = await renderBoardToHtml({
    market: "KOSDAQ",
    status: "missing",
    message: "저장된 KOSDAQ 수급 데이터 없음",
    rows: [],
    markets: [
      { value: "KOSPI", label: "코스피", href: "/investor-flows?period=weekly" },
      {
        value: "KOSDAQ",
        label: "코스닥",
        href: "/investor-flows?market=KOSDAQ&period=weekly",
      },
    ],
    investors: [
      { key: "individual", label: "개인" },
      { key: "foreign", label: "외국인" },
      { key: "institution_total", label: "기관" },
    ],
    receivedAt: null,
    period: {
      value: "weekly",
      label: "주간",
      options: [
        { value: "daily", label: "일간", href: "/investor-flows?market=KOSDAQ" },
        {
          value: "weekly",
          label: "주간",
          href: "/investor-flows?market=KOSDAQ&period=weekly",
        },
        {
          value: "monthly",
          label: "월간",
          href: "/investor-flows?market=KOSDAQ&period=monthly",
        },
      ],
    },
    navigation: {
      offset: 0,
      label: "표시 구간 없음",
      previousHref: null,
      nextHref: null,
    },
  });

  expect(html).toContain('aria-label="시장 선택"');
  expect(html).toContain('href="/investor-flows?period=weekly"');
  expect(html).toContain('href="/investor-flows?market=KOSDAQ&amp;period=weekly"');
  expect(html).toContain('href="/investor-flows?market=KOSDAQ"');
  expect(html).toContain('href="/investor-flows?market=KOSDAQ&amp;period=monthly"');
  expect(html).toContain("코스피");
  expect(html).toContain("코스닥");
  expect(html).toContain("저장된 KOSDAQ 수급 데이터 없음");
});

async function renderBoardToHtml(board: InvestorFlowBoardModel): Promise<string> {
  const stream = await renderToReadableStream(<InvestorFlowBoard board={board} />);
  await stream.allReady;

  return new Response(stream).text();
}
