---
id: phase-2-postgresql-drizzle-repository
phase: 2
status: active
updated: 2026-06-24
---

# Phase 2 — PostgreSQL과 Drizzle

## 목표

개발 DB와 테스트 DB를 분리하고, schema/migration/repository 경계를 갖는 PostgreSQL 기반을 만든다.

## 관련 컨텍스트

- [@architecture](../../architecture.md): DB 경계, schema, job, repository 흐름
- [@decisions](../../decisions.md): PostgreSQL 채택과 초기 데이터 모델 결정
- [@playbook](../../playbook.md): DB 작업 검증과 완료 기준
- [@harness](../../harness.md): Repository Gate, migration, integration test 방향

## 허용 변경 범위

- `db/**`
- `packages/contracts/**`
- `packages/core/**`
- repository와 migration 관련 package
- root package·workspace·TypeScript·linter 설정
- `docs/roadmap.md`
- 이 실행 계획

앱 UI 확장, 외부 provider 연동, 차트·점수·PWA는 변경하지 않는다.

## Acceptance

- [ ] 개발 DB와 테스트 DB가 분리됨
- [ ] schema export와 migration 구조가 정리됨
- [ ] 앱 시작과 migration 실행이 분리됨
- [ ] 최소 `instrument`, `definition`, `observation`, `job run` 테이블이 존재함
- [ ] PK, FK, unique, index, timezone, source metadata가 반영됨
- [ ] Repository interface, 최신·기간 조회, idempotent upsert가 구현됨
- [ ] 실제 PostgreSQL integration test가 통과함

## 검증

최소 Gate는 다음을 포함한다.

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm harness:verify
```

PostgreSQL integration test는 실제 DB가 준비되면 별도 실행 결과를 기록한다.

## 진행 로그

### 2026-06-24

- 상태: 계획 생성
- 선행 조건: Phase 1 merge 후 Phase 2 시작
- 다음: DB 스키마와 migration 구조를 먼저 고정

## 결과

진행 중.
