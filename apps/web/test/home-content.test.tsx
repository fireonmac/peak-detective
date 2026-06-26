import type { InsiderTradeRadarCard } from "@peak-detective/insider-trades";
import type { MarketBaselineBoardItem } from "@peak-detective/market-baselines";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { HomeContent } from "../src/app/page.tsx";

test("home content uses the page shell and renders current priority order", () => {
  const html = renderToStaticMarkup(
    <HomeContent baselines={[baseline()]} insiderTradeRadar={radar()} />,
  );

  expect(html).toContain('aria-labelledby="page-title"');
  expect(html).toContain('id="page-title"');
  expect(html).toContain("오늘의 수사 현황");
  expect(html).toContain("기준선 1개 · 첫 단서 1개");
  expect(html).toContain("min-w-0");
  expect(html).toContain("wrap-break-word");
  expect(html).toContain("sm:text-right");

  const marketBaselineIndex = html.indexOf("주요 시장 기준선");
  const firstClueIndex = html.indexOf("첫 과열 단서");
  expect(marketBaselineIndex).toBeGreaterThan(-1);
  expect(firstClueIndex).toBeGreaterThan(-1);
  expect(marketBaselineIndex).toBeLessThan(firstClueIndex);
});

function baseline(): MarketBaselineBoardItem {
  return {
    id: "nasdaq-composite",
    displayName: "NASDAQ Composite",
    value: "17451.22000",
    unit: "pt",
    compareValue: "17300.00000",
    change: "151.22000",
    changePercent: "0.874",
    observedAt: new Date("2026-06-24T21:10:00.000Z"),
    storedAt: new Date("2026-06-24T21:11:00.000Z"),
    freshnessStatus: "fresh",
    marketStatus: "open",
    message: null,
    sparkline: [
      {
        observedAt: new Date("2026-06-21T21:10:00.000Z"),
        value: 17000,
      },
      {
        observedAt: new Date("2026-06-24T21:10:00.000Z"),
        value: 17451.22,
      },
    ],
  };
}

function radar(): InsiderTradeRadarCard {
  return {
    id: "insider-trade-radar",
    title: "내부자는 탈출 중인가?",
    issuer: {
      issuerCik: "0001045810",
      symbol: "NVDA",
      displayName: "NVIDIA",
    },
    status: "watch",
    statusLabel: "혼재",
    windowDays: 30,
    observedFrom: new Date("2026-05-26T00:00:00.000Z"),
    observedTo: new Date("2026-06-25T00:00:00.000Z"),
    latestTransactionDate: new Date("2026-06-21T00:00:00.000Z"),
    eligibleSaleCount: 1,
    eligibleSaleAmount: "174300.00",
    plannedSaleCount: 1,
    purchaseEvidenceCount: 1,
    excludedTransactionCount: 2,
    totalTransactionCount: 4,
    summary: "NVDA · 최근 30일 적격 매도 1건 · $174,300",
    counterEvidence: "예정 거래 1건 · 내부자 매수 1건 · 제외 거래 2건",
    sourceLabel: "SEC Form 4 · 저장 DB 조회 · 매매 신호 아님",
    transactions: [],
  };
}
