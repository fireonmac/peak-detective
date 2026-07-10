---
id: scheduler-monitoring-v1
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Scheduler Monitoring v1

## 배경

dev/prod Compose stack은 분리되었고, production scheduler만 외부 source를 자동 호출하는 구조도 정리되었다. 이제 남은 운영 문제는 scheduler가 실제로 돌고 있는지, 특정 job이 실패했는지, 마지막 성공 데이터가 오래됐는지를 빠르게 확인하는 것이다.

이 작업은 사용자-facing UI보다 먼저 ops CLI를 만든다. 현재 필요한 것은 사이트 방문자가 보는 화면이 아니라 운영자가 배포 전후와 개발 중에 수집 상태를 확인하는 최소 도구다.

## 작업 계약

- 작업 ID: scheduler-monitoring-v1
- 현재 Phase: Phase 5
- 통합 상태: `scheduler-monitoring-v1` 브랜치에서 Draft PR 예정
- 목표: `job_status`와 `job_runs`를 읽어 scheduler job의 성공, 실패, 지연, stale 상태를 CLI와 운영 문서에서 확인할 수 있게 한다.
- 허용 변경 범위: `packages/jobs`의 read-only scheduler status CLI, 필요한 DB repository read method, root/package scripts, compose ops wrapper, operations 문서, 실행 계획, 관련 테스트
- 변경 금지 범위: UI 화면, 새 schema/migration, pg-boss 도입, alerting/notification, production start 실행, 외부 API 호출 추가, scheduler 실행 정책 변경
- 결정 변경: 없음. 새 런타임 구조나 제품 surface를 추가하지 않는다.

## 목표 그림

운영자는 아래 명령으로 현재 stack의 job 상태를 확인한다.

```bash
pnpm ops:prod:jobs
```

출력은 사람이 바로 읽을 수 있는 table 또는 line summary를 기본으로 하고, 필요하면 `--json`으로 기계가 읽을 수 있는 payload를 출력한다.

예상 정보:

```text
job                                      health  last_status  last_success        next_run            note
market-strip:warm                       ok      succeeded    2026-07-10 17:40    2026-07-10 17:45    fresh
investor-flows:ingest-kospi             warn    succeeded    2026-07-09 18:31    2026-07-10 18:30    due later
insider-trades:ingest-opendart-elestock fail    failed       2026-07-09 20:03    2026-07-10 20:00    last failed
```

## 구현 계획

### 1. 상태 읽기 모델

- 기존 `job_status`를 최신 상태의 primary source로 사용한다.
- 필요하면 최근 `job_runs` N개를 함께 읽어 오류 근거를 보강한다.
- 새 table은 만들지 않는다.
- `job_status`에 아직 row가 없는 job은 `unknown` 또는 `warn`으로 표시한다.

### 2. Job catalog와 기대 job 목록

- status CLI는 scheduler registry와 같은 job 이름을 알아야 한다.
- v1에서는 외부 provider dependency를 만들지 않고 기대 job 목록을 만든다.
  - `market-strip:warm`
  - `investor-flows:ingest-kospi`
  - `investor-flows:ingest-kosdaq`
  - `insider-trades:ingest-sec`
  - `insider-trades:ingest-opendart-elestock`
  - `job-runs:cleanup`
- `INVESTOR_FLOW_INGEST_MARKETS`처럼 env에 따라 달라지는 job은 scheduler와 같은 parsing 규칙을 재사용하거나 공유 helper로 분리한다.
- `createSchedulerJobs`는 DB repository, provider client, cache writer를 요구하므로 status CLI에서 mock dependency를 구성해 호출하지 않는다.
- 초기 구현은 정적 catalog와 env 기반 investor-flow market expansion을 조합한다. 추후 scheduler job profile metadata를 dependency 없이 만들 수 있는 factory가 필요해지면 별도 리팩터링으로 분리한다.
- 외부 provider client를 생성하거나 외부 API를 호출하지 않는다.

### 3. Health 판정

v1 health는 단순하고 설명 가능해야 한다.

- `ok`
  - 마지막 상태가 `succeeded`이고, `nextScheduledFor`가 아직 지나지 않았거나 허용 grace 안에 있음
- `warn`
  - 아직 한 번도 실행 기록이 없음
  - 마지막 상태가 `partial` 또는 `skipped`
  - 마지막 성공이 freshness 기준보다 오래됨
- `fail`
  - 마지막 상태가 `failed`
  - `nextScheduledFor`가 현재 시각보다 지나치게 오래 지났는데 새 실행 기록이 없음
- `unknown`
  - 기대 job인지 판단할 수 없거나 필수 timestamp가 없음

Health 판정은 scheduler 인스턴스를 다시 만들지 않고 DB의 `job_status.nextScheduledFor`, `lastStatus`, `lastSucceededAt`, `lastFailedAt`, `errorSummary`를 CLI 메모리에서 비교해 계산한다. `nextScheduledFor`는 scheduler가 job 완료 또는 skip 시 기록한 값이므로, v1 overdue 판정의 primary source로 사용한다.

초기 기준:

- interval job: `nextScheduledFor + SCHEDULER_STATUS_OVERDUE_GRACE_SECONDS`를 넘으면 overdue
- daily job: `nextScheduledFor + SCHEDULER_STATUS_DAILY_GRACE_MINUTES`를 넘으면 overdue
- market strip: 마지막 성공이 `MARKET_STRIP_WARM_INTERVAL_SECONDS`의 몇 배 이상이면 stale. stale cache TTL 30분을 넘으면 fail 후보로 본다.
- daily data ingest: 마지막 성공이 최근 정상 실행 window를 벗어나면 warn, 마지막 실패가 최신이면 fail

구현 중 실제 코드가 지나치게 복잡해지면 v1은 `lastStatus`, `lastSucceededAt`, `nextScheduledFor`, `errorSummary` 중심으로 줄이고, 세밀한 source별 freshness는 후속으로 남긴다.

### 4. CLI와 ops wrapper

- `packages/jobs`에 read-only CLI를 추가한다.
  - 후보 script: `scheduler:status`
  - 후보 entrypoint: `src/cli/report-scheduler-status.ts`
- root package script를 추가한다.
  - `ops:dev:jobs`
  - `ops:prod:jobs`
- `scripts/ops/compose.mjs`는 dev/prod project와 env file을 고정해 status command를 실행한다.
- status command는 DB 조회만 수행하며 외부 source 호출을 만들지 않는다.

### 5. 운영 문서

- `docs/development/operations.md` 빠른 명령 참조에 job 상태 확인 명령을 추가한다.
- 어떤 상태가 조치 대상인지 짧게 기록한다.
- prod를 실제로 올리지 않아도 `ops:prod:config`와 status command의 한계를 이해할 수 있게 적는다.

## 구현 결과

- `packages/jobs`에 read-only `scheduler:status` CLI를 추가했다.
- status CLI는 외부 provider나 scheduler job dependency를 만들지 않고 `job_status`만 읽는다.
- `market-strip:warm`, KOSPI·KOSDAQ 수급, SEC, OpenDART, cleanup job catalog를 env 기반으로 구성한다.
- `last_status`, `next_scheduled_for`, `error_summary` 기준으로 `OK`, `WARN`, `FAIL`, `UNKNOWN`을 출력한다.
- `--json`, `--fail-on-unhealthy` 옵션을 제공한다.
- root ops command로 production 전용 `pnpm ops:prod:jobs`를 추가했다.
- development scheduler는 기본 비활성화이므로 dev scheduler health wrapper는 두지 않는다.
- operations 문서와 development 문서 지도에 scheduler 상태 조회 흐름을 추가했다.

## 완료 조건

- [x] development scheduler가 기본 비활성화이므로 dev health 조회를 운영 명령으로 제공하지 않는다.
- [x] `pnpm ops:prod:jobs` 경로가 prod project/env 기준으로 정의된다.
- [x] status command는 외부 API를 호출하지 않는다.
- [x] job row가 없거나 마지막 실행이 실패한 경우를 명확히 표시한다.
- [x] market strip, 수급, SEC, OpenDART, cleanup job이 기대 목록에 포함된다.
- [x] stale/overdue 기준이 코드 또는 문서에 남는다.
- [x] operations 문서가 확인 명령과 조치 기준을 설명한다.
- [x] `docs/development/README.md`가 operations 문서의 scheduler status 확인 역할을 드러낸다.
- [x] 관련 unit test, typecheck, lint, docs harness가 통과한다.
- [x] 실제 production start 없이 검증한다.

## 비범위

- `/operations` 같은 UI 화면
- 사용자-facing 화면의 수집 상태 표시
- Slack, email, push alert
- pg-boss migration
- durable queue, retry engine, dead-letter queue
- schema/migration 추가
- production scheduler 실제 실행
- 외부 API 호출량 또는 rate-limit budget 시스템

## 남은 위험과 후속

- UI가 없으면 비개발 운영자가 상태를 보기 어렵다. CLI v1이 충분히 쓰인 뒤, 필요하면 내부 운영 화면 또는 각 데이터 화면의 작은 ingestion status 표시를 후속으로 잡는다.
- `job_status`는 최신 상태 중심이라 긴 장애 추세 분석에는 부족하다. v1은 최근 상태 확인에 집중하고, trend/alert는 후속으로 남긴다.
- source별 freshness 기준은 운영하면서 조정될 수 있다. v1은 보수적 기본값과 문서화된 env override를 우선한다.

## 진행 기록

- 2026-07-10: 작업 계획 작성 시작. UI 없이 CLI 기반 scheduler monitoring v1로 범위를 제한했다.
- 2026-07-10: `job_status` read method, scheduler status catalog/health classifier, read-only CLI, dev/prod ops wrapper, 운영 문서 초안을 구현했다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/jobs exec vitest run test/scheduler-status.test.ts`: 통과, 1 file / 4 tests
- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm lint`: 통과
- `CI=true pnpm typecheck`: 통과
- `node scripts/ops/compose.mjs dev config --quiet`: 통과
- `node scripts/ops/compose.mjs prod config --quiet`: 통과
- `CI=true pnpm ops:dev:jobs -- --json`: 구현 중 한 차례 통과했으나 dev scheduler가 기본 비활성화라 운영 health 명령으로 부적절하다고 판단해 wrapper를 제거함.
- `git diff --check`: 통과
- `CI=true pnpm --filter @peak-detective/jobs test`: 처음에는 sandbox의 localhost Postgres 접근 제한으로 기존 integration test 2개가 `connect EPERM 127.0.0.1:55432`에서 실패. 권한 승인 후 재실행에서는 로컬 `localhost:55432` Postgres가 떠 있지 않아 같은 기존 integration test 2개가 `ECONNREFUSED`로 실패. 새 unit test와 typecheck는 별도 통과.
