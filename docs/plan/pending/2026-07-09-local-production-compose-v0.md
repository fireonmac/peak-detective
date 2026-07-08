---
id: local-production-compose-v0
phase: 5
status: pending
updated: 2026-07-09
---

# Phase 5 — Local Production Compose V0

## 보류 이유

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

- [ ] web, PostgreSQL, Valkey/Redis, market-strip warmer가 Compose 서비스로 정의됨
- [ ] restart policy와 healthcheck가 있음
- [ ] Postgres volume과 백업/복구 초안이 문서화됨
- [ ] `.env.example`이 로컬 운영에 필요한 값을 설명함
- [ ] 수동 배포 절차가 `git pull`, `docker compose up -d --build` 수준으로 문서화됨
- [ ] secret은 git 밖에서 관리한다는 경계가 문서화됨
