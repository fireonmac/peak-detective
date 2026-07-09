---
id: market-strip-web-read-boundary
phase: 5
status: completed
created: 2026-07-09
completed: 2026-07-09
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

- [x] web production code가 `createYahooChartProvider` 같은 external provider factory를 직접 import하지 않는다.
- [x] web production code가 market strip warming 함수를 export하지 않는다.
- [x] cache miss와 Redis 실패는 화면에서 item-level missing/stale 상태로 유지된다.
- [x] jobs의 `market-strip:warm` 경로가 cache writer와 provider 조립 책임을 계속 가진다.
- [x] market strip 테스트가 read-only web boundary와 jobs warmer boundary를 분리해 검증한다.

## 선행 조건

- 현재 scheduler registry 경계 정리 작업이 PR로 분리되어 있을 것.
- market strip warmer가 scheduler에 등록되어 있는 상태일 것.

## 검증 후보

- `pnpm --filter web test -- market-strip`
- `pnpm --filter web typecheck`
- `pnpm --filter @peak-detective/jobs test -- warm-market-strip`
- `pnpm --filter @peak-detective/jobs typecheck`
- `node scripts/harness/check-docs.mjs`

## 작업 계약

- 작업 ID: `market-strip-web-read-boundary`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-web-read-boundary` 브랜치
- 목표: 웹 market strip 경로를 cache read-only consumer로 명확히 하고 provider warming 조립을 jobs 책임으로 유지한다.
- 관련 컨텍스트: `apps/web/src/app/README.md#market-strip`, `packages/market-baselines/README.md`, `packages/jobs/README.md`
- 허용 변경 범위: 웹 market strip read boundary, 관련 테스트, market-baselines/jobs 경계 테스트, operations 문서 확인
- 변경 금지 범위: 항목 구성, Redis/Valkey 저장 포맷, scheduler cadence, provider 추가, UI 디자인
- 완료 조건: Acceptance 충족, 변경 범위 검증 통과, pre-commit-review 기록, 완료 계획과 roadmap 갱신
- 실행할 검증: 검증 후보 명령과 필요 시 `pnpm lint`
- 결정 변경: 없음

## 진행 로그

- 2026-07-09: pending 계획을 active로 승격하고 작업 범위를 확정했다.
- 2026-07-09: 웹 market strip에서 warming/provider 조립 export를 제거하고 Redis/Valkey read adapter만 남겼다.
- 2026-07-09: provider/parser/snapshot 조립 테스트를 `market-baselines`로 옮기고, web 테스트는 cache read-only 동작 중심으로 정리했다.
- 2026-07-09: `market-baselines`에 `MarketStripCacheReader`와 read service를 추가해 cache miss/read failure를 provider 독립 missing snapshot으로 변환하게 했다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/market-baselines test` — 통과
- `CI=true pnpm --filter web test -- market-strip` — 통과
- `CI=true pnpm exec vitest run test/warm-market-strip.test.ts` (`packages/jobs`) — 통과
- `CI=true pnpm --filter @peak-detective/market-baselines typecheck` — 통과
- `CI=true pnpm --filter web typecheck` — 통과
- `CI=true pnpm --filter @peak-detective/jobs typecheck` — 통과
- `CI=true pnpm lint` — 통과
- `git diff --check` — 통과
- `node scripts/harness/check-docs.mjs` — 통과
- `CI=true pnpm harness:verify` — sandbox 밖 실행 통과. sandbox 내부에서는 PostgreSQL localhost 접근 제한으로 DB integration 단계가 실패했다.

참고: `CI=true pnpm --filter @peak-detective/jobs test -- warm-market-strip`와 `... -- test/warm-market-strip.test.ts`는 Vitest 패턴이 패키지 integration test까지 함께 실행되어 sandbox의 PostgreSQL localhost 접근 제한(`EPERM 127.0.0.1:55432`)에 걸렸다. warm job 자체는 `packages/jobs`에서 파일을 직접 지정해 검증했다.

## Pre-commit Review

- 목표 달성: 웹 production read path에서 provider factory와 warming export를 제거했고, `market-strip:warm`은 jobs handler에 남아 있다.
- 경계/유연성: cache read service는 `MarketStripCacheReader`만 알며, Redis/Valkey 구현은 web adapter가 조립한다.
- 선언성/가독성: web 테스트는 cache read 상태만 검증하고, provider/parser/snapshot 테스트는 domain 패키지로 이동했다.
- 테스트/검증: targeted test, typecheck, lint, whitespace check를 통과했다.
- 운영 위험/문서 정합성: app README와 market-baselines README를 read-only web boundary 기준으로 갱신했다. UI와 scheduler cadence, cache key/serialization format은 변경하지 않았다.

## 결과

- `apps/web/src/app/_lib/market-strip.ts`는 `getCachedMarketStripSnapshot` read facade만 제공한다.
- `apps/web/src/app/_lib/market-strip-cache.ts`는 Redis/Valkey reader adapter와 missing reader fallback만 제공한다.
- `packages/market-baselines/src/market-strip/read-service.ts`가 cache read model의 missing/failure 변환을 소유한다.
- PR 범위의 후속 작업은 현재 없음.
