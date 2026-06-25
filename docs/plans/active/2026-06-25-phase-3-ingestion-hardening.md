---
id: phase-3-ingestion-hardening
phase: 3
status: active
updated: 2026-06-25
---

# Phase 3 — 수집 안정성 보강

## 목표

내부자 거래 수집 세로 슬라이스에서 provider 목록 조회 실패와 DB 저장 중간 실패가 운영 감사성과 재실행 안정성을 해치지 않도록 보강한다.

## 관련 컨텍스트

- [@architecture](../../architecture.md): Job, Repository, Application Service 경계
- [@playbook](../../playbook.md): Job과 Repository 검증 기준
- [완료된 Phase 3 계획](../completed/2026-06-25-phase-3-first-data-vertical-slice.md): 첫 데이터 세로 슬라이스 완료 기준

## 허용 변경 범위

- `packages/jobs/**`
- `packages/db/**`
- 이 실행 계획

UI, schema migration, live SEC provider, Queue, Hono, PWA는 변경하지 않는다.

## Acceptance

- [ ] 내부자 거래 provider 목록 조회 실패가 failed `job_runs`에 기록됨
- [ ] 내부자 거래 filing과 transactions upsert가 하나의 DB transaction으로 처리됨
- [ ] 관련 unit/integration test가 실패·재실행 경계를 검증함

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

## 결과

진행 중.
