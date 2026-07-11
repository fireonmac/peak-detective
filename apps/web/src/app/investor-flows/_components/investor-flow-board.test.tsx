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

test("investor flow board renders summary with accumulated amounts when fresh", async () => {
  const html = await renderBoardToHtml({
    market: "KOSPI",
    status: "fresh",
    message: null,
    rows: [
      {
        observedOn: "2026-07-10",
        label: "07-10",
        rangeLabel: "2026-07-10",
        rangeStart: "2026-07-10",
        rangeEnd: "2026-07-10",
        values: {
          individual: { buyAmountEokKrw: 100, sellAmountEokKrw: 80, netBuyAmountEokKrw: 20 },
          foreign: { buyAmountEokKrw: 200, sellAmountEokKrw: 250, netBuyAmountEokKrw: -50 },
          institution_total: { buyAmountEokKrw: 150, sellAmountEokKrw: 120, netBuyAmountEokKrw: 30 },
          pension: { buyAmountEokKrw: 50, sellAmountEokKrw: 40, netBuyAmountEokKrw: 10 },
        },
      },
      {
        observedOn: "2026-07-11",
        label: "07-11",
        rangeLabel: "2026-07-11",
        rangeStart: "2026-07-11",
        rangeEnd: "2026-07-11",
        values: {
          individual: { buyAmountEokKrw: 120, sellAmountEokKrw: 90, netBuyAmountEokKrw: 30 },
          foreign: { buyAmountEokKrw: 180, sellAmountEokKrw: 200, netBuyAmountEokKrw: -20 },
          institution_total: { buyAmountEokKrw: 130, sellAmountEokKrw: 140, netBuyAmountEokKrw: -10 },
          pension: { buyAmountEokKrw: 40, sellAmountEokKrw: 30, netBuyAmountEokKrw: 10 },
        },
      },
    ],
    markets: [
      { value: "KOSPI", label: "코스피", href: "/investor-flows" },
    ],
    investors: [
      { key: "individual", label: "개인" },
      { key: "foreign", label: "외국인" },
      { key: "institution_total", label: "기관" },
    ],
    receivedAt: new Date(),
    period: {
      value: "daily",
      label: "일간",
      options: [
        { value: "daily", label: "일간", href: "/investor-flows" },
      ],
    },
    navigation: {
      offset: 0,
      label: "07-10 ~ 07-11",
      previousHref: null,
      nextHref: null,
    },
  });

  expect(html).toContain("기간 누적 수급");
  expect(html).toContain("2026-07-10 ~ 2026-07-11");

  expect(html).toContain("순매수");
  expect(html).toContain("거래대금");
  expect(html).toContain('aria-label="순매수 +50억"');
  expect(html).toContain("220억");
  expect(html).toContain("170억");

  expect(html).toContain('aria-label="순매수 -70억"');
  expect(html).toContain("380억");
  expect(html).toContain("450억");

  expect(html).toContain('aria-label="순매수 +20억"');
  expect(html).toContain("280억");
  expect(html).toContain("260억");
});

test("investor flow board summary treats sell or net values as available data", async () => {
  const html = await renderBoardToHtml({
    market: "KOSPI",
    status: "fresh",
    message: null,
    rows: [
      {
        observedOn: "2026-07-10",
        label: "07-10",
        rangeLabel: "2026-07-10",
        rangeStart: "2026-07-10",
        rangeEnd: "2026-07-10",
        values: {
          individual: { buyAmountEokKrw: null, sellAmountEokKrw: 90, netBuyAmountEokKrw: -90 },
          foreign: { buyAmountEokKrw: null, sellAmountEokKrw: null, netBuyAmountEokKrw: null },
          institution_total: { buyAmountEokKrw: null, sellAmountEokKrw: null, netBuyAmountEokKrw: null },
          pension: { buyAmountEokKrw: null, sellAmountEokKrw: null, netBuyAmountEokKrw: null },
        },
      },
    ],
    markets: [
      { value: "KOSPI", label: "코스피", href: "/investor-flows" },
    ],
    investors: [
      { key: "individual", label: "개인" },
    ],
    receivedAt: new Date(),
    period: {
      value: "daily",
      label: "일간",
      options: [
        { value: "daily", label: "일간", href: "/investor-flows" },
      ],
    },
    navigation: {
      offset: 0,
      label: "07-10",
      previousHref: null,
      nextHref: null,
    },
  });

  expect(html).toContain('aria-label="순매수 -90억"');
  expect(html).toContain("매도");
  expect(html).toContain("90억");
});

async function renderBoardToHtml(board: InvestorFlowBoardModel): Promise<string> {
  const stream = await renderToReadableStream(<InvestorFlowBoard board={board} />);
  await stream.allReady;

  return new Response(stream).text();
}
