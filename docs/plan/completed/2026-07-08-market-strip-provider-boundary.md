---
id: market-strip-provider-boundary
phase: 5
status: completed
updated: 2026-07-08
completed: 2026-07-08
---

# Phase 5 — Market Strip Provider Boundary

## 작업 계약

- 작업 ID: `market-strip-provider-boundary`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-v0` 브랜치에서 Market Strip V0 후속 개선으로 진행
- 목표: 시장 스트립 데이터 source가 언제든 교체될 수 있고 추후 실시간 source도 붙일 수 있도록 provider 경계를 분리한다.
- 관련 컨텍스트: [앱 README](../../../apps/web/src/app/README.md), [경험과 인터페이스 기준](../../development/design.md#경험-목표), [데이터 신뢰도 표현](../../development/design.md#데이터-신뢰도-표현), [Market Strip V0](2026-07-08-market-strip-v0.md)
- 허용 변경 범위: `apps/web/src/app/_lib/market-strip.ts`, 관련 테스트, 앱 README, 이 실행 계획, roadmap 상태
- 변경 금지 범위: 실제 신규 realtime source 연결, DB schema, ingestion job, 알림, 차트, production cache infra
- 완료 조건: UI는 provider를 모르고, market strip 조립은 provider interface와 item definition으로 동작하며, FRED는 교체 가능한 provider 구현 중 하나로 남는다.
- 실행한 검증: `node scripts/harness/check-docs.mjs`, `pnpm --filter web test`, `pnpm --filter web lint`, `pnpm --filter web typecheck`, `pnpm --filter web build`
- 결정 변경: 없음

## 구현 결과

- `MarketStripProvider`를 추가해 source별 raw point 조회를 provider 경계 뒤로 분리했다.
- `MarketStripItemDefinition`을 추가해 item을 provider id, source key, formatter, optional derive function으로 조립하게 했다.
- FRED CSV fetch/parse는 `fred-daily` provider 구현으로 이동했다.
- `MarketStripStatus`에 `fresh`를 추가해 realtime provider가 같은 item contract로 들어올 수 있게 했다.
- `JPY/KRW`는 source-specific 구현이 아니라 derived item 함수로 표현했다.
- `createStaticMarketStripProvider` 테스트 helper로 provider swap과 partial failure를 검증했다.

## Acceptance

- [x] provider interface가 명시됨
- [x] FRED fetch/parse가 provider 구현 뒤로 들어감
- [x] item 조립이 source hardcode 배열이 아니라 definition 기반으로 동작함
- [x] `JPY/KRW` 같은 derived item이 provider-independent derive 함수로 표현됨
- [x] 테스트가 source 교체/부분 실패 가능성을 고정함
- [x] 문서와 roadmap이 실제 상태와 일치함

## 검증 기록

```text
node scripts/harness/check-docs.mjs
Documentation harness passed: 36 Markdown files, 15 role aliases, 14 rule groups.

pnpm --filter web test
Test Files  4 passed (4)
Tests  13 passed (13)

pnpm --filter web lint
eslint passed.

pnpm --filter web typecheck
tsc --noEmit passed.

pnpm --filter web build
Compiled successfully.
Route (app)
├ ƒ /
├ ○ /_not-found
└ ƒ /insider-trades
```

## Pre-commit review

- 목표 달성: source 교체와 future realtime을 위한 provider boundary가 추가됐다.
- 경계/유연성: UI는 `MarketStripSnapshot`만 알고, provider/sourceKey/derive는 `_lib/market-strip.ts`에 격리됐다.
- 선언성/가독성: item definition과 provider 구현이 분리되어 FRED가 기본 provider 중 하나로만 남았다.
- 테스트/검증: provider swap, partial failure, FRED CSV parser, SSR shell, docs/lint/typecheck/build를 확인했다.
- 운영 위험/문서 정합성: 실제 realtime source와 Gold live source는 아직 붙이지 않았고 후속 작업으로 남긴다.
