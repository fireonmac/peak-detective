---
id: unified-job-scheduler
phase: 5
status: completed
created: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — Unified Job Scheduler

## 배경

Local Production Compose V0는 `market-strip-warmer`를 별도 컨테이너로 운영했고, KRX 수급 일일 수집 연결 작업은 `investor-flow-ingester`를 추가했다.

이 방식은 빠르게 배포 가능한 장점이 있지만, cron 성격의 job이 계속 늘어나면 컨테이너, 로그, 환경변수, 장애 확인 지점이 job 수만큼 증가한다. 사용자는 하나의 scheduler에서 job을 관리하고 로그를 깔끔하게 보는 구조를 원한다.

다만 지금 단계에서 durable queue를 직접 구현하거나 pg-boss, BullMQ를 즉시 도입하면 배포 전 복잡도가 커진다. 이번 작업은 학습효과를 위해 scheduler의 기본 문제를 직접 다루되, queue 시스템을 만들지 않는 선에 머문다.

## 목표

`market-strip-warmer`와 `investor-flow-ingester`를 단일 `scheduler` 컨테이너 아래로 통합하고, 코드 기반 job registry, PostgreSQL 실행 기록, 중복 실행 방지, retention cleanup을 갖춘다.

## 범위

- `@peak-detective/jobs`에 scheduler CLI와 job registry를 추가한다.
- 기존 `market-strip:warm` command를 scheduler job으로 등록한다.
- 기존 `investor-flows:ingest-kospi` 일일 수집을 scheduler job으로 등록한다.
- 여러 job이 같은 tick에 due 되면 priority와 등록 순서로 메모리 배열에서 순차 실행한다.
- 같은 job의 중복 실행은 PostgreSQL advisory lock으로 skip한다.
- `job_runs`에 `scheduled_for`, `started_at`, `finished_at`, `status`, `duration`, 처리량, error summary를 기록한다.
- `job_status` 또는 동등한 최신 상태 저장소에 마지막 성공, 마지막 실패, 다음 예정 시각, 최근 상태를 기록한다.
- 오래된 실행 기록은 기본 30일 retention으로 정리한다.
- Docker Compose의 background job 표면을 `scheduler` 하나로 정리한다.
- 운영 runbook을 `docker compose logs scheduler` 중심으로 갱신한다.

## 변경 금지 범위

- 직접 durable queue 구현
- pending job table 구현
- retry/backoff engine 직접 구현
- worker pool, priority queue, concurrency scheduler 구현
- missed-run replay 보장
- dead letter queue
- dashboard
- pg-boss 또는 BullMQ 도입
- KRX 수급 source 의미, 화면 UI, market strip 표시 정책 변경

## 실행 정책

scheduler는 주기적으로 현재 시각 기준 due job 목록을 계산한다. due 목록은 영속 저장하지 않고 같은 process tick 안의 메모리 배열로만 다룬다.

```text
due jobs 계산
priority, registry order로 정렬
각 job에 advisory lock 시도
lock 획득 시 실행
lock 실패 시 skipped 기록
실행 결과를 job_runs/job_status에 기록
```

동시에 due 된 여러 job은 병렬 실행하지 않는다. 앞 job이 길어지면 뒤 job은 지연 실행되며, 지연 여부는 `scheduled_for`와 `started_at` 차이로 확인한다.

외부 source 호출 중에는 DB transaction을 열지 않는다. DB write는 upsert와 상태 기록 순간에만 짧게 수행한다.

## pg-boss 이행 기준

다음 조건 중 2개 이상이 실제 운영 문제로 나타나면 pg-boss 도입 계획으로 전환한다.

- job별 retry/backoff 정책이 달라진다.
- 실패 job만 수동 재실행해야 한다.
- 여러 worker가 같은 작업 목록을 나눠 처리해야 한다.
- scheduler 중단 중 놓친 실행을 반드시 보정해야 한다.
- dead letter와 redrive가 필요하다.
- job 상태 dashboard가 필요하다.
- advisory lock과 직접 상태 관리가 지저분해진다.

BullMQ는 Redis 기반 고처리량 병렬 queue가 필요하다는 증거가 생기기 전까지 장기 분기점으로만 둔다.

## Acceptance

- [x] Compose background job 서비스가 단일 `scheduler`로 정리된다.
- [x] `market-strip:warm`과 KOSPI 수급 일일 수집이 scheduler registry에 등록된다.
- [x] 같은 tick에 due 된 여러 job이 순차 실행되고 `scheduled_for`와 `started_at`이 분리 기록된다.
- [x] 같은 job 중복 실행은 advisory lock으로 skip되며 skip 기록이 남는다.
- [x] `job_runs`와 `job_status` 또는 동등한 저장소가 실행 이력과 최신 상태를 보여준다.
- [x] 실행 이력 retention cleanup이 기본 30일 기준으로 동작한다.
- [x] 운영 문서에서 로그와 수동 실행 방법이 `scheduler` 기준으로 갱신된다.
- [x] queue, worker pool, retry/backoff engine을 직접 구현하지 않는다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/core typecheck`
- `CI=true pnpm --filter @peak-detective/db typecheck`
- `CI=true pnpm --filter @peak-detective/db test`
- `CI=true pnpm --filter @peak-detective/jobs typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`
- `CI=true pnpm typecheck`
- `CI=true pnpm lint`
- `node scripts/harness/check-docs.mjs`
- `docker compose config`
- `docker compose build scheduler`

## 결과

- `docker-compose.yml`의 background job 표면을 `scheduler` 하나로 통합했다.
- `@peak-detective/jobs`에 scheduler CLI, job registry, advisory lock 실행, job status recorder를 추가했다.
- `market-strip:warm`, `investor-flows:ingest-kospi`, `job-runs:cleanup`을 registry에 등록했다.
- `job_runs.scheduled_for`, `job_status`, `skipped` job status를 추가했다.
- 기존 job별 scheduler CLI인 `schedule-investor-flows:pykrx`는 제거했다.
