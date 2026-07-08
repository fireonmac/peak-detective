---
id: local-production-compose-v0
phase: 5
status: completed
updated: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — Local Production Compose V0

## 작업 계약

- 작업 ID: `local-production-compose-v0`
- 현재 Phase: Phase 5
- 통합 상태: PR #18 merge 후 `main` 최신화, `local-production-compose-v0` 브랜치에서 착수
- 목표: 로컬 24시간 서버에서 web, PostgreSQL, Valkey, market-strip warmer를 Docker Compose stack으로 격리 운영할 수 있게 한다.
- 관련 컨텍스트: [D-025 — 초기 운영은 Local Production Compose로 시작한다](../../development/decisions.md#d-025--초기-운영은-local-production-compose로-시작한다), [시스템 기준](../../development/architecture.md), [작업 수행 규약](../../agent/playbook.md)
- 허용 변경 범위: `docker-compose.yml`, `.env.example`, Docker build/entrypoint 파일, package scripts, 운영 README 또는 관련 development 문서, healthcheck, restart policy, volume/backup 초안
- 변경 금지 범위: cloud provider 배포, managed database/cache 전환, full CI/CD와 observability stack, production secret 값 커밋
- 완료 조건: Compose stack에서 web, PostgreSQL, Valkey, market-strip warmer의 책임과 실행 방법이 코드와 문서로 정의되고, deterministic gate와 가능한 compose config 검증이 통과한다.
- 실행할 검증: `docker compose config`, `node scripts/harness/check-docs.mjs`, `pnpm lint`, `pnpm typecheck`, 변경 범위 테스트, 가능하면 compose build/config smoke
- 결정 변경: 기존 D-025 범위 안에서 구현. 새 구조 결정을 만들 정도의 범위 변경은 없음.

## 배경

초기 운영 방향은 로컬 24시간 서버에서 Docker Compose로 시작하기로 결정했다. Market strip latest cache와 background warm command는 준비됐지만, 아직 web, cache, DB, warmer를 하나의 로컬 운영 단위로 묶는 compose/runbook은 없다.

## 목표

로컬 서버 OS를 앱 의존성으로 오염시키지 않고, Docker Compose로 web, PostgreSQL, Valkey/Redis, background job을 격리 실행한다.

## 관련 결정

- [D-025 — 초기 운영은 Local Production Compose로 시작한다](../../development/decisions.md#d-025--초기-운영은-local-production-compose로-시작한다)

## 허용 변경 범위

- `docker-compose.yml`
- `.env.example`
- package scripts
- 운영 README 또는 관련 development 문서
- healthcheck, restart policy, volume/backup 초안

## 변경 금지 범위

- cloud provider 배포
- managed database/cache 전환
- full CI/CD와 observability stack
- production secret 값 커밋

## Acceptance 초안

- [x] web, PostgreSQL, Valkey/Redis, market-strip warmer가 Compose 서비스로 정의됨
- [x] restart policy와 healthcheck가 있음
- [x] Postgres volume과 백업/복구 초안이 문서화됨
- [x] `.env.example`이 로컬 운영에 필요한 값을 설명함
- [x] 수동 배포 절차가 `git pull`, `docker compose up -d --build` 수준으로 문서화됨
- [x] secret은 git 밖에서 관리한다는 경계가 문서화됨

## 진행 로그

### 2026-07-09 — active 승격

- 상태: 완료
- 기록: 이전 market strip PR이 main에 병합된 뒤 `main`을 fast-forward 최신화하고 `local-production-compose-v0` 브랜치에서 착수했다.

### 2026-07-09 — Compose stack 구현

- 상태: 완료
- 변경:
  - `Dockerfile`과 `.dockerignore`를 추가해 web/warmer가 같은 workspace build context에서 각각 `web`, `worker` target 이미지로 빌드되도록 구성했다.
  - `docker-compose.yml`에 `web`, `market-strip-warmer`, restart policy, healthcheck, service dependency를 추가했다.
  - `apps/web/src/app/api/health/route.ts`를 추가해 web container healthcheck가 내부 Route Handler를 확인하게 했다.
  - `docs/development/operations.md`에 시작, 갱신, 로그, market strip warmer, PostgreSQL 백업/복구 초안, 장애 범위를 기록했다.
  - `.env.example`에 host용 env와 compose 내부 env를 구분해 추가했다.
- 검증:
  - `docker compose config` 통과
  - `docker compose build web market-strip-warmer` 통과
  - `docker compose up -d --build` 통과
  - `docker compose ps`에서 `postgres`, `valkey`, `web`, `market-strip-warmer` healthy 확인
  - `curl -fsS http://127.0.0.1:3000/api/health` 통과
  - `docker compose exec valkey valkey-cli exists market-strip:latest:v1` 결과 `1`
  - `node scripts/harness/check-docs.mjs` 통과
  - `pnpm lint` 통과
  - `pnpm typecheck` 통과
  - `pnpm test:harness` 통과

## 결과

Local Production Compose V0는 로컬 서버에서 역할별 컨테이너를 하나의 stack으로 운영할 수 있는 최소 단위를 제공한다. 이 작업은 managed service나 cloud scheduler를 도입하지 않고, 이후 장애 관찰 결과에 따라 web, DB, cache, job 중 필요한 부분만 분리할 수 있는 구조를 만든다.

## 남은 위험

- `market-strip-warmer`는 단순 loop 방식이다. 실패 재시도 정책, backoff, job history가 필요해지면 queue 또는 scheduler 전용 실행기로 재검토한다.
- PostgreSQL 복구 절차는 초안이다. 실제 운영 전에는 백업 파일 보관 위치, 암호화, 복구 rehearsal를 별도 작업으로 확인해야 한다.
- HTTPS, reverse proxy, DNS, 원격 접근 보안은 이번 범위가 아니며 공개 운영 직전 별도 작업으로 다룬다.
