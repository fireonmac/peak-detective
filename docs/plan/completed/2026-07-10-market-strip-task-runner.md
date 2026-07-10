---
id: market-strip-task-runner
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Market Strip Task Runner

## 배경

상단 헤더의 환율·시장 지표는 web runtime에서 Redis/Valkey cache만 읽는다. 실제 Yahoo Finance, Coinbase 외부 호출은 scheduler의 `market-strip:warm` job에서 수행한다.

현재 web request path는 외부 API를 직접 호출하지 않지만, warmer 내부 source 조회는 기존에 `Promise.all`로 병렬 실행됐다. 외부 source 호출 경계를 다른 수집 job과 맞추기 위해 `@peak-detective/task-runner`를 적용했다.

## 작업 계약

- 작업 ID: market-strip-task-runner
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-task-runner` 브랜치에서 Draft PR 예정
- 목표: market strip warmer source 조회를 task-runner 기반 순차 실행으로 바꾼다.
- 허용 변경 범위: market-baselines snapshot source runner, jobs warm-market-strip config/metadata, scheduler env wiring, 관련 tests/docs
- 변경 금지 범위: web header 외부 호출 추가, Redis cache 구조 변경, source provider 교체, FreeSIS 작업 포함
- 결정 변경: 없음. web read path는 cache read로 유지한다.

## 완료 조건

- [x] `market-strip:warm` 외부 source 조회가 `runSequentialTasks`를 통해 순차 실행된다.
- [x] source 요청 delay/timeout을 scheduler config로 제어할 수 있다.
- [x] warmer summary와 job metadata에서 attempted request count를 확인할 수 있다.
- [x] web header read path는 Redis/Valkey cache read만 유지한다.
- [x] 관련 테스트와 문서 검증이 통과한다.

## 진행 기록

- 2026-07-10: `market-baselines`의 market strip source 조회를 `runSequentialTasks` 기반으로 변경했다.
- 2026-07-10: `MARKET_STRIP_WARM_REQUEST_DELAY_MS`, `MARKET_STRIP_WARM_REQUEST_TIMEOUT_MS` scheduler env를 추가했다.
- 2026-07-10: `MARKET_STRIP_WARM_INTERVAL_SECONDS` 기본값을 300초로 조정해 market strip warmer가 기본 5분마다 갱신되도록 했다.
- 2026-07-10: `market-strip:warm` summary와 job metadata에 `requestCount`를 추가했다.
- 2026-07-10: web header read path는 기존 Redis/Valkey cache read 경계 그대로 유지했다.

## 검증 기록

- `CI=true pnpm install`: 통과. workspace dependency 추가 후 node_modules 복구
- `CI=true pnpm --filter @peak-detective/market-baselines typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/market-baselines test`: 통과, 6 files / 23 tests
- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/jobs exec vitest run test/warm-market-strip.test.ts test/create-scheduler-jobs.test.ts`: 통과, 2 files / 4 tests
- `docker compose config`: 통과
- `CI=true pnpm lint`: 통과
- `CI=true pnpm typecheck`: 통과
- `git diff --check`: 통과
- `node scripts/harness/check-docs.mjs`: 통과, 58 Markdown files / 15 role aliases / 18 rule groups
