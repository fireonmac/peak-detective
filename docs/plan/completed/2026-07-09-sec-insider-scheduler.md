---
id: sec-insider-scheduler
phase: 5
status: completed
created: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — SEC Insider Scheduler

## 배경

Unified Job Scheduler 작업으로 `market-strip:warm`, `investor-flows:ingest-kospi`, `job-runs:cleanup`은 단일 scheduler 컨테이너에서 관리되기 시작했다.

하지만 내부자 거래 화면의 SEC 경로는 아직 Next.js 서버 요청 중 SEC EDGAR를 직접 호출하는 임시 구조를 남기고 있었다. 공개 배포와 반복 트래픽을 고려하면 외부 source 호출은 사용자 요청 경계가 아니라 scheduler 수집 경계에서 처리해야 한다.

동시에 이전 scheduler 구조는 `scheduler`와 `job-registry`가 구체 도메인 job, DB adapter, cache warmer를 직접 알기 쉬운 형태였다. 새 지표와 job이 늘어날수록 일반 실행기와 제품별 handler의 책임을 분리할 필요가 있었다.

## 목표

SEC Form 4 내부자 거래를 scheduler job으로 매일 수집할 수 있게 등록하고, jobs 패키지 안에서 scheduler engine, adapter, job handler, CLI 조립 경계를 분리한다.

## 범위

- KST 일간 스케줄 계산을 공통 유틸로 분리한다.
- 기존 도메인별 job 실행 파일을 `packages/jobs/src/job-handlers/` 아래로 이동한다.
- `packages/jobs/src/scheduler/`는 일반 `SchedulerJob` 실행 계약과 registry 검증만 알도록 줄인다.
- PostgreSQL status recorder와 advisory lock 구현은 `scheduler-adapters/`로 분리한다.
- 제품 job 조립은 `job-handlers/create-scheduler-jobs.ts`에서 수행한다.
- `insider-trades:ingest-sec` daily KST job을 등록한다.
- scheduler CLI가 `SecEdgarFilingProvider`와 `DrizzleInsiderTransactionRepository`를 조립한다.
- SEC 수집 env와 운영 문서를 추가한다.
- 현재 PR에 섞지 않을 web read-boundary 정리 작업은 pending 문서로 분리한다.

## 변경 금지 범위

- `/insider-trades` SEC 화면의 DB read path 전환
- OpenDART 저장 수집 job 구현
- 내부자 거래 DB schema 또는 migration 변경
- SEC parser 의미 변경
- market-strip, investor-flow 화면 UI 변경
- pg-boss 또는 BullMQ 도입

## 실행 정책

이번 작업 후 scheduler 경계는 다음처럼 나뉜다.

```text
src/scheduler/
  순수 SchedulerJob 실행 엔진과 일반 registry 검증

src/scheduler-adapters/
  PostgreSQL status recorder, advisory lock 같은 인프라 adapter

src/job-handlers/
  domain use-case를 job 실행 단위로 감싸는 handler

src/job-handlers/create-scheduler-jobs.ts
  제품 job 목록을 SchedulerJob[]로 조립

src/cli/
  env, provider, repository, cache writer concrete 구현 조립
```

## Acceptance

- [x] `scheduler` engine은 도메인 패키지, DB 구현, Redis/Valkey 구현을 직접 import하지 않는다.
- [x] 도메인별 실행 파일은 `job-handlers/` 아래로 이동한다.
- [x] DB 기반 scheduler status recorder와 advisory lock은 `scheduler-adapters/`로 분리된다.
- [x] `insider-trades:ingest-sec` job이 scheduler job 목록에 등록된다.
- [x] SEC 수집 job은 `scheduled_for`, job kind, 실행 결과를 `job_runs`에 남긴다.
- [x] SEC 수집 env가 `.env.example`과 `docker-compose.yml`에 추가된다.
- [x] 운영 문서에 SEC scheduler job과 남은 request-time 임시 경로가 구분되어 기록된다.
- [x] 후속 web read-boundary 작업은 현재 PR 범위에 섞지 않고 pending 문서로 분리된다.

## 실행한 검증

- `node scripts/harness/check-docs.mjs`
- `git diff --check origin/main...HEAD`
- `CI=true pnpm lint`
- `CI=true pnpm typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`

## 결과

- `packages/jobs/src/scheduler/`는 일반 scheduler 계약 중심으로 좁혀졌다.
- `packages/jobs/src/scheduler-adapters/`와 `packages/jobs/src/job-handlers/` 경계가 생겼다.
- `packages/jobs/README.md`에 jobs 패키지 내부 책임과 새 job 추가 흐름을 기록했다.
- `docs/development/code.md`에는 특정 jobs 구조가 아니라 일반적인 코드 배치·의존성 경계 원칙만 남겼다.
- `SEC_USER_AGENT`, `SEC_INSIDER_INGEST_RUN_AT_KST`, `SEC_INSIDER_INGEST_SKIP_WEEKENDS`, `SEC_INSIDER_INGEST_MAX_FILINGS_PER_ISSUER`, `SEC_INSIDER_INGEST_REQUEST_DELAY_MS` env가 추가됐다.
- PR #28로 작업을 올렸다.

## 남은 후속 작업

- [Insider Trades DB Read Path](../pending/2026-07-09-insider-trades-db-read-path.md)
- [Investor Flow Web Read Boundary](../pending/2026-07-09-investor-flow-web-read-boundary.md)
- [Market Strip Web Read Boundary](../pending/2026-07-09-market-strip-web-read-boundary.md)
