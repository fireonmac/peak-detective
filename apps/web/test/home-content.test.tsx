import { renderToReadableStream } from "react-dom/server";
import { expect, test } from "vitest";
import Home from "../src/app/page.tsx";

async function renderHomeToHtml(props?: Parameters<typeof Home>[0]): Promise<string> {
  const stream = await renderToReadableStream(await Home(props));
  await stream.allReady;

  return new Response(stream).text();
}

test("home content renders a minimal insider sale board with SEC rows", async () => {
  const html = await renderHomeToHtml();

  expect(html).toContain('aria-label="내부자 매수·매도 전광판"');
  expect(html).toContain("내부자 매수·매도 전광판");
  expect(html).toContain("고점탐정");
  expect(html).toContain("SEC Form 4 insider trade tape");
  expect(html).toContain("SEC 연결됨");
  expect(html).toContain("반도체");
  expect(html).toContain("AI 플랫폼");
  expect(html).toContain("정유/에너지");
  expect(html).toContain('aria-label="반도체 감시 대상 기업"');
  expect(html).toContain('href="/?ticker=NVDA"');
  expect(html).toContain('href="/?ticker=AMD"');
  expect(html).toContain('href="/?theme=ai-platforms&amp;ticker=MSFT"');
  expect(html).toContain('href="/?theme=energy&amp;ticker=XOM"');
  expect(html).not.toContain(">전체<");
  expect(html).toContain("AMD");
  expect(html).toContain("브로드컴");
  expect(html).toContain("마이크론");
  expect(html).toContain("인텔");
  expect(html).toContain('aria-current="page"');
  expect(html).toContain("https://www.google.com/s2/favicons?domain=nvidia.com&amp;sz=64");
  expect(html).toContain("max-h-[min(560px,calc(100vh-260px))] overflow-auto");
  expect(html).toContain("grid-cols-[minmax(150px,1.15fr)_minmax(260px,2fr)_minmax(120px,0.85fr)_minmax(110px,0.65fr)_minmax(86px,0.45fr)]");
  expect(html).toContain("sticky top-0");
  expect(html).toContain("종목");
  expect(html).toContain("엔비디아");
  expect(html).toContain("NVDA");
  expect(html).toContain("Example Officer");
  expect(html).toContain("임원");
  expect(html).toContain("규모");
  expect(html).toContain("사유");
  expect(html).toContain("매도");
  expect(html).toContain("매수");
  expect(html).not.toContain(">적격 매도<");
  expect(html).not.toContain(">내부자 매수<");
  expect(html).toContain("세금 원천징수");
  expect(html).toContain("옵션 행사");
  expect(html).toContain("보상 과정의 자동 매도 성격");
  expect(html).toContain("옵션 행사입니다");
  expect(html).not.toContain("코드 F");
  expect(html).not.toContain("코드 M");
  expect(html).toContain("17.4만 달러");
  expect(html).toContain("1.1만 달러");
  expect(html).toContain("500주");
  expect(html).toContain("거래일");
  expect(html).toContain("inline-flex w-fit justify-self-start tabular-nums");
  expect(html).toContain('data-slot="tooltip-trigger"');
  expect(html).toContain("2026년 6월 22일");
  expect(html).not.toContain('title="2026년 6월 22일"');
  expect(html).toMatch(/오늘|[0-9,]+일 전|[0-9,]+년 전/);
  expect(html).toContain("SEC Form 4 · 내부자 매수·매도 표시 · 매매 신호 아님");
  expect(html).toContain("최근 Form 4 1건 · 거래 4건 확인");
  expect(html).toContain("옵션 행사 1건");
  expect(html).toContain("세금 원천징수 1건");
  expect(html).not.toContain(">원문<");
  expect(html).not.toContain('aria-labelledby="page-title"');
  expect(html).not.toContain("검색, 종목 상세 페이지");
  expect(html).not.toContain("EIA 원유 재고");
  expect(html).not.toContain("KOSPI 시장 압력 지도");
});

test("home content can filter the board by ticker inside a theme", async () => {
  const html = await renderHomeToHtml({
    searchParams: Promise.resolve({ theme: "energy", ticker: "XOM" }),
  });

  expect(html).toContain('aria-label="정유/에너지 감시 대상 기업"');
  expect(html).toContain('href="/?theme=energy&amp;ticker=XOM"');
  expect(html).not.toContain(">전체<");
  expect(html).toContain("엑슨모빌");
  expect(html).toContain("XOM");
  expect(html).toContain("표시할 거래 없음");
  expect(html).not.toContain("최근 조회한 Form 4 범위 안에서 원장에 표시할 매수·매도 거래가 없습니다.");
  expect(html).not.toContain("최근 Form 4 확인 대상 없음 · 보상·세금 원천징수·옵션 행사는 제외 기준");
  expect(html).not.toContain("SEC Form 4 · 내부자 매수·매도 표시 · 매매 신호 아님 · 최근 Form 4 확인 대상 없음");
  expect(html).not.toContain("empty-insider-sale-board-row");
  expect(html).not.toContain('aria-label="거래일 --"');
  expect(html).not.toContain("Example Officer");
});
