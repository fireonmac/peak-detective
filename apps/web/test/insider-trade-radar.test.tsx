import type { InsiderTradeRadarCard } from "@peak-detective/insider-trades";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { InsiderTradeRadarSection } from "../src/app/insider-trade-radar.tsx";

test("insider trade radar renders observed facts and counter evidence", () => {
  const html = renderToStaticMarkup(<InsiderTradeRadarSection radar={radar()} />);

  expect(html).toContain('aria-labelledby="insider-trade-radar-title"');
  expect(html).toContain('data-slot="card"');
  expect(html).toContain('data-slot="badge"');
  expect(html).toContain("내부자는 탈출 중인가?");
  expect(html).toContain("혼재");
  expect(html).toContain("NVDA · 최근 30일 적격 매도 1건");
  expect(html).toContain("예정 거래 1건 · 내부자 매수 1건 · 제외 거래 2건");
  expect(html).toContain("SEC Form 4 · 저장 DB 조회 · 매매 신호 아님");
  expect(html).toContain("Example Officer");
  expect(html).toContain("$174,300");
  expect(html).toContain("10b5-1");
  expect(html).toContain("wrap-break-word");
  expect(html).toContain("w-full min-w-0 grid-cols-3");
  expect(html).toContain("lg:min-w-72");
  expect(html).not.toContain("grid min-w-72 grid-cols-3");
});

test("insider trade radar renders no-new-filing state separately from failure", () => {
  const html = renderToStaticMarkup(
    <InsiderTradeRadarSection
      radar={{
        ...radar(),
        status: "missing",
        statusLabel: "새 신고 없음",
        latestTransactionDate: null,
        eligibleSaleCount: 0,
        eligibleSaleAmount: null,
        plannedSaleCount: 0,
        purchaseEvidenceCount: 0,
        excludedTransactionCount: 0,
        totalTransactionCount: 0,
        summary: "NVDA · 최근 30일 적격 매도 없음",
        counterEvidence: "예정 거래 확인 없음 · 내부자 매수 없음 · 제외 거래 없음",
        transactions: [],
      }}
    />,
  );

  expect(html).toContain("새 신고 없음");
  expect(html).toContain("최근 거래 없음");
  expect(html).toContain("최근 30일 새 신고가 없어 표시할 적격 매도 거래가 없습니다.");
});

test("insider trade radar renders failed lookup state without implying no trades", () => {
  const html = renderToStaticMarkup(
    <InsiderTradeRadarSection
      radar={{
        ...radar(),
        status: "failed",
        statusLabel: "확인 실패",
        latestTransactionDate: null,
        eligibleSaleCount: 0,
        eligibleSaleAmount: null,
        plannedSaleCount: 0,
        purchaseEvidenceCount: 0,
        excludedTransactionCount: 0,
        totalTransactionCount: 0,
        summary: "내부자 거래 데이터를 불러오지 못했습니다.",
        counterEvidence: "원천 DB 조회가 회복되면 SEC Form 4 기준으로 다시 표시합니다.",
        sourceLabel: "SEC Form 4 · DB 조회 실패 · 매매 신호 아님",
        transactions: [],
      }}
    />,
  );

  expect(html).toContain("확인 실패");
  expect(html).toContain("최근 거래 없음");
  expect(html).toContain(
    "내부자 거래 데이터를 확인하지 못했습니다. 원천 DB 조회가 회복되면 다시 표시합니다.",
  );
  expect(html).not.toContain("최근 30일 표시할 적격 매도 거래가 없습니다.");
});

function radar(overrides: Partial<InsiderTradeRadarCard> = {}): InsiderTradeRadarCard {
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
    transactions: [
      {
        id: "sale-1",
        transactionDate: new Date("2026-06-21T00:00:00.000Z"),
        ownerName: "Example Officer",
        transactionCode: "S",
        category: "eligible_sale",
        shares: "1200.00000000",
        pricePerShare: "145.25000000",
        amount: "174300.00",
        plannedStatus: "yes",
      },
    ],
    ...overrides,
  };
}
