import { renderToReadableStream } from "react-dom/server";
import { expect, test } from "vitest";
import RootLayout from "../layout.tsx";
import Home from "../page.tsx";
import InsiderTradesPage from "./page.tsx";
import { homeRedirectHref } from "./_lib/config.ts";

async function renderInsiderTradesToHtml(props?: Parameters<typeof InsiderTradesPage>[0]): Promise<string> {
  const root = await RootLayout({
    children: await InsiderTradesPage(props),
  });
  const stream = await renderToReadableStream(
    root,
  );
  await stream.allReady;

  return new Response(stream).text();
}

test("home redirects to the insider trades board route", async () => {
  expect(homeRedirectHref({ theme: "energy", ticker: "XOM" })).toBe(
    "/insider-trades?theme=energy&ticker=XOM",
  );

  await expect(
    Home({
      searchParams: Promise.resolve({ theme: "energy", ticker: "XOM" }),
    }),
  ).rejects.toThrow("NEXT_REDIRECT");
});

test("insider trades content renders Korean semiconductor rows by default", async () => {
  const html = await renderInsiderTradesToHtml();
  const headerHtml = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
  const footerHtml = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));

  expect(html).toContain('aria-label="내부자 매수·매도 전광판"');
  expect(html).toContain("내부자 매수·매도 전광판");
  expect(html).toContain("고점탐정");
  expect(html).toContain('aria-label="사이트 내비게이션"');
  expect(headerHtml).toContain("내부자 매수·매도");
  expect(headerHtml).toContain('aria-label="다크 모드 전환"');
  expect(headerHtml).not.toContain("테마");
  expect(headerHtml).not.toContain("데이터");
  expect(html.indexOf("<header")).toBeLessThan(html.indexOf("<section"));
  expect(headerHtml).toContain("시장");
  expect(headerHtml).toContain("시장 체온계");
  expect(headerHtml).toContain("USD/KRW");
  expect(headerHtml).toContain("JPY/KRW");
  expect(headerHtml).not.toContain("100 JPY/KRW");
  expect(headerHtml).toContain("WTI");
  expect(headerHtml).toContain("NASDAQ");
  expect(headerHtml).toContain("Gold");
  expect(headerHtml).toContain("BTC/USD");
  expect(headerHtml).toContain("시장 지표를 불러오지 못했습니다.");
  expect(headerHtml).not.toContain("테마 감시");
  expect(headerHtml).not.toContain("공시 원장");
  expect(headerHtml).not.toContain("대상");
  expect(headerHtml).not.toContain("소스");
  expect(headerHtml).not.toContain("OpenDART");
  expect(headerHtml).not.toContain("삼성전자");
  expect(headerHtml).not.toContain("한국 반도체");
  expect(headerHtml).not.toContain("미국 반도체");
  expect(headerHtml).not.toContain("AI 플랫폼");
  expect(headerHtml).not.toContain("정유/에너지");
  expect(html.indexOf("<footer")).toBeGreaterThan(html.indexOf("</section>"));
  expect(footerHtml).toContain('aria-label="사이트 푸터"');
  expect(footerHtml).toContain("모든 판단의 최종 책임은 사용자에게 있으므로");
  expect(footerHtml).toContain("서비스 정보");
  expect(footerHtml).toContain("문의");
  expect(footerHtml).toContain("https://t.me/peakdetective");
  expect(footerHtml).toContain("t.me/peakdetective");
  expect(footerHtml).not.toContain("한국 반도체");
  expect(footerHtml).not.toContain("인텔");
  expect(html).not.toContain("OpenDART 연결됨");
  expect(html).toContain("한국 반도체");
  expect(html).toContain("미국 반도체");
  expect(html).toContain("AI 플랫폼");
  expect(html).toContain("정유/에너지");
  expect(html).toContain('aria-label="한국 반도체 감시 대상 기업"');
  expect(html).toContain("내부자 매수·매도");
  expect(html.indexOf("내부자 매수·매도")).toBeLessThan(html.indexOf('aria-label="한국 반도체 감시 대상 기업"'));
  expect(html).toContain('href="/insider-trades?ticker=005930"');
  expect(html).toContain('href="/insider-trades?ticker=000660"');
  expect(html).toContain('href="/insider-trades?theme=semiconductors&amp;ticker=NVDA"');
  expect(html).toContain('href="/insider-trades?theme=ai-platforms&amp;ticker=MSFT"');
  expect(html).toContain('href="/insider-trades?theme=energy&amp;ticker=XOM"');
  expect(html).not.toContain(">전체<");
  expect(html).toContain("삼성전자");
  expect(html).toContain("SK하이닉스");
  expect(html).toContain("005930");
  expect(html).toContain("000660");
  expect(html).toContain("KOSPI");
  expect(html).toContain('aria-current="page"');
  expect(html).not.toContain("https://www.google.com/s2/favicons");
  expect(html).not.toContain("/company-logos/");
  expect(html).toContain("max-h-[min(560px,calc(100vh-260px))] overflow-auto");
  expect(html).toContain("grid-cols-[minmax(150px,1.15fr)_minmax(260px,2fr)_minmax(120px,0.85fr)_minmax(110px,0.65fr)_minmax(86px,0.45fr)]");
  expect(html).toContain("sticky top-0");
  expect(html).toContain("종목");
  expect(html).toContain("거래일 기준 최근 1년 (2025년 7월 05일~2026년 7월 05일)");
  expect(html.indexOf("거래일 기준 최근 1년")).toBeGreaterThan(html.indexOf("홍길동"));
  expect(html).toContain("홍길동");
  expect(html).toContain("대표이사");
  expect(html).toContain("규모");
  expect(html).toContain("사유");
  expect(html).toContain('aria-label="광고 영역"');
  expect(html).toContain("AdSense 광고 영역 -- 728 x 90");
  expect(html.indexOf('aria-label="광고 영역"')).toBeLessThan(html.indexOf("종목"));
  expect(html).toContain("매도");
  expect(html).not.toContain(">적격 매도<");
  expect(html).not.toContain(">내부자 매수<");
  expect(html).not.toContain("코드 F");
  expect(html).not.toContain("코드 M");
  expect(html).toContain("1,200주");
  expect(html).toContain("거래일");
  expect(html).toContain("inline-flex w-fit justify-self-start tabular-nums");
  expect(html).toContain('data-slot="tooltip-trigger"');
  expect(html).toContain("2026년 7월 04일");
  expect(html).not.toContain('title="2026년 6월 22일"');
  expect(html).toMatch(/오늘|[0-9,]+일 전|[0-9,]+년 전/);
  expect(html).not.toContain("OpenDART 임원·주요주주 소유보고 · 보유 증감 기준 · 투자 판단 아님");
  expect(html).not.toContain("OpenDART 1개사 · 보고 1건 확인");
  expect(html).not.toContain("최근 Form 4 1건 · 거래 1건 확인");
  expect(html).not.toContain("보상·세금 원천징수·옵션 행사는 제외 기준");
  expect(html).not.toContain(">원문<");
  expect(html).not.toContain('aria-labelledby="page-title"');
  expect(html).not.toContain("검색, 종목 상세 페이지");
  expect(html).not.toContain("EIA 원유 재고");
  expect(html).not.toContain("KOSPI 시장 압력 지도");
});

test("insider trades content can filter Korean semiconductor rows by ticker", async () => {
  const html = await renderInsiderTradesToHtml({
    searchParams: Promise.resolve({ ticker: "000660" }),
  });

  expect(html).toContain('aria-label="한국 반도체 감시 대상 기업"');
  expect(html).toContain("SK하이닉스");
  expect(html).toContain("000660");
  expect(html).toContain("김하이닉");
  expect(html).toContain("매수");
  expect(html).toContain("300주");
  expect(html).not.toContain("홍길동");
});

test("insider trades content still renders SEC rows for the US semiconductor theme", async () => {
  const html = await renderInsiderTradesToHtml({
    searchParams: Promise.resolve({ theme: "semiconductors", ticker: "NVDA" }),
  });

  expect(html).toContain("미국 반도체");
  expect(html).not.toContain("SEC 연결됨");
  expect(html).toContain("엔비디아");
  expect(html).toContain("NVDA");
  expect(html).toContain("NASDAQ");
  expect(html).toContain("Example Officer");
  expect(html).toContain("매도");
  expect(html).toContain("매수");
  expect(html).toContain(">세금<");
  expect(html).toContain("옵션 행사");
  expect(html).toContain("17.4만 달러");
  expect(html).toContain("1.1만 달러");
  expect(html).toContain("500주");
  expect(html).toContain("2026년 6월 22일");
  expect(html).not.toContain("SEC Form 4 · 내부자 매수·매도 표시 · 투자 판단 아님");
  expect(html).not.toContain("최근 Form 4 1건 · 거래 4건 확인");
  expect(html).not.toContain("옵션 행사 1건");
  expect(html).not.toContain("세금 원천징수 1건");
  expect(html).not.toContain(">원문<");
  expect(html).not.toContain('aria-labelledby="page-title"');
  expect(html).not.toContain("검색, 종목 상세 페이지");
  expect(html).not.toContain("EIA 원유 재고");
  expect(html).not.toContain("KOSPI 시장 압력 지도");
});

test("insider trades content can filter the board by ticker inside a theme", async () => {
  const html = await renderInsiderTradesToHtml({
    searchParams: Promise.resolve({ theme: "energy", ticker: "XOM" }),
  });

  expect(html).toContain('aria-label="정유/에너지 감시 대상 기업"');
  expect(html).toContain('href="/insider-trades?theme=energy&amp;ticker=XOM"');
  expect(html).not.toContain(">전체<");
  expect(html).toContain("엑슨모빌");
  expect(html).toContain("XOM");
  expect(html).toContain("Talley Darrin L");
  expect(html).toContain("매도");
  expect(html).toContain("16.8만 달러");
  expect(html).toContain("2026년 3월 16일");
  expect(html).not.toContain("표시할 거래 없음");
  expect(html).not.toContain("최근 조회한 Form 4 범위 안에서 원장에 표시할 매수·매도 거래가 없습니다.");
  expect(html).not.toContain("최근 Form 4 확인 대상 없음 · 보상·세금 원천징수·옵션 행사는 제외 기준");
  expect(html).not.toContain("SEC Form 4 · 내부자 매수·매도 표시 · 투자 판단 아님 · 최근 Form 4 확인 대상 없음");
  expect(html).not.toContain("empty-insider-sale-board-row");
  expect(html).not.toContain('aria-label="거래일 --"');
  expect(html).not.toContain("Example Officer");
});
