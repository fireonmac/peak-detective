---
id: phase-3-ingestion-hardening
phase: 3
status: completed
updated: 2026-06-25
completed: 2026-06-25
---

# Phase 3 — 수집 안정성 보강

## 목표

내부자 거래 수집 세로 슬라이스에서 provider 목록 조회 실패와 DB 저장 중간 실패가 운영 감사성과 재실행 안정성을 해치지 않도록 보강한다.

## 관련 컨텍스트

- [@architecture](../../development/architecture.md): Job, Repository, Application Service 경계
- [@playbook](../../agent/playbook.md): Job과 Repository 검증 기준
- [완료된 Phase 3 계획](../completed/2026-06-25-phase-3-first-data-vertical-slice.md): 첫 데이터 세로 슬라이스 완료 기준

## 허용 변경 범위

- `packages/jobs/**`
- `packages/db/**`
- 이 실행 계획

UI, schema migration, live SEC provider, Queue, Hono, PWA는 변경하지 않는다.

## Acceptance

- [x] 내부자 거래 provider 목록 조회 실패가 failed `job_runs`에 기록됨
- [x] 내부자 거래 filing과 transactions upsert가 하나의 DB transaction으로 처리됨
- [x] 관련 unit/integration test가 실패·재실행 경계를 검증함

## 검증

```text
pnpm --filter @peak-detective/jobs test
pnpm --filter @peak-detective/jobs typecheck
pnpm --filter @peak-detective/db test
pnpm --filter @peak-detective/db typecheck
node scripts/harness/check-docs.mjs
```

## 진행 로그

### 2026-06-25

- 상태: 계획 생성
- 다음: provider 목록 조회 실패 기록과 DB transaction 저장을 구현한다.

### 2026-06-25 — 구현과 검증

- 상태: 검증 완료, 커밋 승인 대기
- 범위: 내부자 거래 Job이 provider 목록 조회 실패도 failed `job_runs`로 기록하도록 변경, 내부자 거래 filing과 transactions upsert를 DB transaction으로 묶음, 관련 unit/integration test 추가
- 검증: `pnpm --filter @peak-detective/jobs typecheck` 통과, `pnpm --filter @peak-detective/db typecheck` 통과, `pnpm --filter @peak-detective/jobs test` 통과, `pnpm --filter @peak-detective/db test` 통과, `node scripts/harness/check-docs.mjs` 통과, `pnpm test:harness` 통과
- Pre-commit review: 새 provider, schema, queue, UI 변경 없이 기존 Repository/Job 경계 안에서 실패 감사성과 저장 원자성만 보강함. 커밋은 pre-commit safety check와 사용자 승인 후 진행한다.

### 2026-06-25 — PR 준비

- 상태: 전체 검증 완료, Draft PR #10 생성
- 검증: `pnpm harness:verify`는 샌드박스에서 PostgreSQL localhost 접속 `EPERM`으로 1회 실패했고, 동일 명령을 권한 승격 후 재실행해 통과했다.
- PR 정리: 열린 PR #9 `문서 heading slug 테스트 추가`는 현재 브랜치에 patch-equivalent로 포함되어 중복 PR로 판단한다.

### 2026-06-25 — 완료 정리

- 상태: PR #10이 `main`에 통합된 뒤 active lifecycle 정리를 보강
- 수습: 완료된 hardening 계획을 `completed/`로 이동하고 roadmap의 active 상태를 실제 상태와 맞췄다.
- 하네스 보강: active 계획이 없는 상태를 `@roadmap`이 명시할 수 있도록 `check-docs`를 갱신했다.

## 결과

내부자 거래 수집 실패 감사성과 저장 원자성 보강을 완료했고, Phase 3 PR 통합 후 lifecycle 정리를 완료했다.
