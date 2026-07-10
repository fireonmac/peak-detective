---
id: external-ingest-job-foundation
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — External Ingest Job Foundation

## 작업 계약

- 작업 ID: external-ingest-job-foundation
- 현재 Phase: Phase 5
- 통합 상태: `external-ingest-job-foundation` 브랜치에서 Draft PR 예정
- 목표: 화면에 표시되는 내부자 거래 종목이 scheduler 수집 대상에서 빠지지 않게 하고, OpenDART/SEC 외부 호출을 pg-boss 전환과 충돌하지 않는 job handler 경계로 정리한다.
- 관련 컨텍스트: `docs/development/decisions.md#d-028--초기-scheduler는-단일-컨테이너와-실행-기록까지만-직접-구현한다`, `docs/development/operations.md#scheduler`, `apps/web/src/app/insider-trades/README.md`
- 허용 변경 범위: 내부자 거래 표시 종목 공통 정의, SEC/OpenDART scheduler 수집 대상 연결, OpenDART provider 순차 요청 처리, 외부 호출 실행 helper, 관련 unit/job 테스트와 운영 문서
- 변경 금지 범위: pg-boss 도입, 자체 queue/status table 추가, retry/backoff engine 구현, dead-letter queue 구현, web request path 외부 API 호출 재도입, Redis cache 추가, UI 대규모 개편
- 완료 조건:
  - [x] `/insider-trades` 화면 표시 종목과 SEC/OpenDART scheduler 수집 대상이 같은 공통 정의에서 파생된다.
  - [x] SEC scheduler 기본 수집 대상이 화면에 표시되는 SEC 종목 전체를 포함한다.
  - [x] OpenDART provider가 종목별 요청을 병렬 실행하지 않는다.
  - [x] 공통 실행 helper는 queue가 아니라 순차 실행, delay, timeout, 부분 실패 집계만 담당한다.
  - [x] `job_runs` metadata가 대상 수, 요청 수, 처리 수, 실패 수를 확인할 수 있게 유지된다.
  - [x] 문서는 pg-boss 전환과 충돌하지 않는 경계를 명시한다.
- 실행할 검증:
  - `node scripts/harness/check-docs.mjs`
  - `CI=true pnpm --filter @peak-detective/insider-trades test`
  - `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
  - `CI=true pnpm --filter @peak-detective/jobs test`
  - `CI=true pnpm --filter @peak-detective/jobs typecheck`
  - `CI=true pnpm --filter web test -- insider-trades`
  - `CI=true pnpm --filter web typecheck`
  - `git diff --check`
- 결정 변경: 없음. D-028의 범위 안에서 queue가 아닌 handler 실행 경계를 정리한다.

## 진행 기록

- 2026-07-10: 깨끗한 `main` 기준에서 작업을 시작했다. 이전 미커밋 초안은 폐기했고, 이 계획을 기준으로 새 브랜치에서 진행한다.
- 2026-07-10: `packages/insider-trades`에 내부자 거래 board issuer 정의를 추가하고 web config와 SEC/OpenDART scheduler 대상이 이를 공유하도록 변경했다.
- 2026-07-10: OpenDART issuer 요청을 순차 실행 helper로 전환하고 delay, timeout, provider partial failure metadata를 추가했다.
- 2026-07-10: operations와 route/package README에 queue가 아닌 handler 실행 경계와 pg-boss 재검토 경계를 기록했다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm --filter web typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/insider-trades test`: 통과, 7 files / 22 tests
- `CI=true pnpm --filter @peak-detective/jobs test`: sandbox 로컬 DB 연결 제한으로 최초 실패 후 승인 권한으로 재실행 통과, 13 files / 28 tests
- `CI=true pnpm --filter web test -- insider-trades`: 통과, 6 files / 19 tests
- `docker compose config`: 통과
- `git diff --check`: 통과
- `CI=true pnpm lint`: 통과

## Pre-commit Review

- 목표 달성: 화면 board issuer 정의를 `@peak-detective/insider-trades`로 옮기고 web, SEC 기본 provider, OpenDART scheduler/CLI가 같은 정의에서 파생되게 했다.
- 경계/유연성: pg-boss나 자체 queue table은 추가하지 않았고, 순차 실행 helper는 provider 내부 실행 제어만 담당한다.
- 선언성/가독성: web config는 선택·링크 helper만 남고 종목 데이터는 도메인 패키지로 이동했다.
- 테스트/검증: OpenDART 순차 요청, provider partial failure, SEC board 대상 정합성, jobs metadata를 fixture 테스트로 검증했다.
- 운영 위험/문서 정합성: OpenDART live API smoke는 실행하지 않았고, 운영 문서에 delay/timeout env와 pg-boss 재검토 경계를 남겼다.

## 남은 위험

- OpenDART live API는 검증에서 직접 호출하지 않는다. 순차 실행은 fixture/mock fetch 테스트로 검증한다.
- 종목 수가 더 크게 늘면 현재 scheduler 한 job의 실행 시간이 늘어난다. durable queue, retry/backoff, dead-letter가 필요해지는 시점은 D-028의 pg-boss 재검토 트리거로 남긴다.
