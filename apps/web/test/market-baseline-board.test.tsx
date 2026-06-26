import type { MarketBaselineBoardItem } from "@peak-detective/market-baselines";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MarketBaselineBoardSection } from "../src/app/market-baseline-board.tsx";

test("market baseline board renders delayed, stale, missing, and failed states", () => {
  const html = renderToStaticMarkup(
    <MarketBaselineBoardSection
      baselines={[
        baseline({
          id: "bitcoin-usd",
          displayName: "Bitcoin/USD",
          value: "64210.12000",
          changePercent: "1.759",
          freshnessStatus: "delayed",
          message: "지연 제공된 값입니다.",
        }),
        baseline({
          id: "gold-usd",
          displayName: "Gold/USD",
          value: "2321.45000",
          changePercent: "-0.300",
          freshnessStatus: "stale",
          message: "마지막 정상 값이 오래되었습니다.",
        }),
        baseline({
          id: "kospi-composite",
          displayName: "KOSPI Composite",
          value: null,
          changePercent: null,
          observedAt: null,
          freshnessStatus: "missing",
          message: "아직 수집된 기준선 값이 없습니다.",
          sparkline: [],
        }),
        baseline({
          id: "usd-krw",
          displayName: "USD/KRW",
          value: null,
          changePercent: null,
          observedAt: null,
          freshnessStatus: "failed",
          message: "기준선 데이터를 불러오지 못했습니다.",
          sparkline: [],
        }),
      ]}
    />,
  );

  expect(html).toContain("지연");
  expect(html).toContain("수집 상태: 지연 제공된 값입니다.");
  expect(html).toContain("오래됨");
  expect(html).toContain("수집 상태: 마지막 정상 값이 오래되었습니다.");
  expect(html).toContain("없음");
  expect(html).toContain("수집 상태: 아직 수집된 기준선 값이 없습니다.");
  expect(html).toContain("실패");
  expect(html).toContain("수집 실패: 기준선 데이터를 불러오지 못했습니다.");
  expect(html).toContain("--");
  expect(html).toContain("Bitcoin/USD 30일 흐름");
  expect(html).toContain("30일 흐름 없음");
  expect(html).toContain('data-slot="badge"');
  expect(html).toContain("wrap-break-word");
  expect(html).toContain("min-w-0");
});

test("market baseline board keeps the expected responsive grid contract", () => {
  const html = renderToStaticMarkup(
    <MarketBaselineBoardSection baselines={[baseline()]} />,
  );

  expect(html).toContain('aria-labelledby="market-baselines-title"');
  expect(html).toContain('data-slot="card"');
  expect(html).toContain("grid-cols-2");
  expect(html).toContain("lg:grid-cols-6");
  expect(html).toContain("min-h-36");
});

function baseline(
  overrides: Partial<MarketBaselineBoardItem> = {},
): MarketBaselineBoardItem {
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
    ...overrides,
  };
}
