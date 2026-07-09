---
id: market-strip-web-read-boundary
phase: 5
status: pending
created: 2026-07-09
---

# Phase 5 — Market Strip Web Read Boundary

## 배경

상단 시장 strip은 scheduler warmer가 Redis/Valkey에 저장한 최신 snapshot을 웹에서 읽는 구조가 목표다. 현재 read path는 cache-only 원칙을 대체로 지키지만, `apps/web/src/app/_lib/market-strip.ts` 안에 `warmMarketStripCache`와 Yahoo provider 조립이 남아 있다.

이 함수는 테스트와 이전 구현의 흔적으로 보이며 production RSC가 직접 사용하지는 않는다. 그러나 웹 패키지 안에 provider warming 코드가 남아 있으면, 향후 화면 요청에서 외부 시장 provider를 호출해도 되는 것처럼 보이는 잘못된 신호가 된다.

## 목표

웹의 market strip 경계를 read-only cache consumer로 명확히 만든다. cache warming과 provider 조립은 jobs 패키지의 scheduler/warmer 책임으로 남기고, 웹은 cache miss를 missing/stale 상태로만 표현한다.

## 범위

- `apps/web/src/app/_lib/market-strip.ts`에서 warming/provider 조립 export 제거 또는 테스트 전용 분리
- market strip cache store의 read-only 역할과 Redis/Valkey adapter 역할 명확화
- 기존 site shell 상단 strip 표시, stale fallback, missing 상태 유지
- 관련 테스트를 cache read 중심으로 정리
- operations 문서의 market strip scheduler/read 경계 확인

## 변경 금지 범위

- market strip 항목 구성 변경
- Redis/Valkey 저장 포맷 변경
- scheduler cadence 변경
- 가격·환율 provider 추가
- UI 디자인 개편

## Acceptance

- [ ] web production code가 `createYahooChartProvider` 같은 external provider factory를 직접 import하지 않는다.
- [ ] web production code가 market strip warming 함수를 export하지 않는다.
- [ ] cache miss와 Redis 실패는 화면에서 item-level missing/stale 상태로 유지된다.
- [ ] jobs의 `market-strip:warm` 경로가 cache writer와 provider 조립 책임을 계속 가진다.
- [ ] market strip 테스트가 read-only web boundary와 jobs warmer boundary를 분리해 검증한다.

## 선행 조건

- 현재 scheduler registry 경계 정리 작업이 PR로 분리되어 있을 것.
- market strip warmer가 scheduler에 등록되어 있는 상태일 것.

## 검증 후보

- `pnpm --filter web test -- market-strip`
- `pnpm --filter web typecheck`
- `pnpm --filter @peak-detective/jobs test -- warm-market-strip`
- `pnpm --filter @peak-detective/jobs typecheck`
- `node scripts/harness/check-docs.mjs`
