---
id: phase-2-postgresql-drizzle-repository
phase: 2
status: completed
updated: 2026-06-24
completed: 2026-06-24
---

# Phase 2 — PostgreSQL과 Drizzle

## 목표

개발 DB와 테스트 DB를 분리하고, schema/migration/repository 경계를 갖는 PostgreSQL 기반을 만든다.

## 관련 컨텍스트

- [@architecture](../../development/architecture.md): DB 경계, schema, job, repository 흐름
- [@decisions](../../development/decisions.md): PostgreSQL 채택과 초기 데이터 모델 결정
- [@playbook](../../agent/playbook.md): DB 작업 검증과 완료 기준
- [@harness](../../agent/harness.md): Repository Gate, migration, integration test 방향

## 허용 변경 범위

- `db/**`
- `packages/core/**`
- `packages/db/**`
- root package, workspace, TypeScript, CI 설정
- `docs/plan/roadmap.md`
- 이 실행 계획

앱 UI 확장, 외부 provider 연동, 차트·점수·PWA는 변경하지 않았다.

## Acceptance

- [x] 개발 DB와 테스트 DB가 분리됨
- [x] schema export와 migration 구조가 정리됨
- [x] 앱 시작과 migration 실행이 분리됨
- [x] 최소 `instrument`, `definition`, `observation`, `job run` 테이블이 존재함
- [x] PK, FK, unique, index, timezone, source metadata가 반영됨
- [x] Repository interface, 최신·기간 조회, idempotent upsert가 구현됨
- [x] 실제 PostgreSQL integration test가 통과함

## 검증

다음 명령을 실행했다.

```text
pnpm install
docker compose ps
pnpm typecheck
pnpm --filter @peak-detective/db migrate
pnpm --filter @peak-detective/db test
pnpm lint
pnpm harness:verify
```

## 진행 로그

### 2026-06-24

- 완료: `docker-compose.yml`과 `db/init/001-create-test-db.sql`로 개발 DB와 테스트 DB를 분리했다.
- 완료: `packages/core`에 Drizzle과 독립적인 observation repository contract를 추가했다.
- 완료: `packages/db`에 Drizzle schema, migration, PostgreSQL connection, repository 구현을 추가했다.
- 완료: `market_instruments`, `indicator_definitions`, `indicator_observations`, `job_runs` 테이블에 PK, FK, unique, index, timezone, source metadata를 반영했다.
- 완료: observation idempotent upsert, latest 조회, 기간 조회를 실제 PostgreSQL integration test로 검증했다.
- 완료: CI에 PostgreSQL service를 추가하고 전체 harness gate가 DB integration test를 포함하도록 했다.
- 검증: `pnpm harness:verify` 통과. 문서 검사, lint, typecheck, test, build가 모두 통과했다.

## 결과

Phase 2의 DB foundation은 완료했다. 다음 작업은 Phase 3 active plan에 따라 첫 외부 데이터 세로 슬라이스를 `Job -> DB -> Application Service -> RSC` 흐름으로 구현하는 것이다.
