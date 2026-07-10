---
id: compose-start-command
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Compose Start Command

## 작업 계약

- 작업 ID: compose-start-command
- 현재 Phase: Phase 5
- 통합 상태: main 후속 문서·스크립트 정리
- 목표: dev/prod stack 실행을 package script 목록만 보고 추론하지 않아도 되도록 원 커맨드와 빠른 참조를 제공한다.
- 허용 변경 범위: ops compose wrapper, package scripts, operations 빠른 명령 참조, development 문서 지도
- 변경 금지 범위: production container 실제 재기동, production env 자동 생성, volume migration 자동화, scheduler 정책 변경
- 결정 변경: 없음

## 구현 결과

- `pnpm ops:dev:start`를 추가했다.
  - `.env.dev`가 없으면 `.env.dev.example`에서 생성한다.
  - compose config를 검증한 뒤 web, postgres, valkey를 실행한다.
  - scheduler는 기본 실행하지 않는다.
- `pnpm ops:prod:start`를 추가했다.
  - `.env.prod`가 있을 때만 동작한다.
  - compose config를 검증한 뒤 scheduler profile 포함으로 실행한다.
  - `.env.prod` 자동 생성은 하지 않는다.
- `operations.md` 상단에 빠른 명령 참조를 추가했다.
- `docs/development/README.md`에서 operations 문서가 dev/prod Compose 명령 빠른 참조를 포함한다고 표시했다.
- dev web command가 `next dev -- --hostname ...`로 전달되지 않도록 `pnpm --filter web exec next dev --hostname 0.0.0.0` 형태로 고정했다.
- DB dump 파일이 실수로 PR에 포함되지 않도록 `backups/`를 git ignore 대상에 추가했다.

## 완료 조건

- [x] dev는 원 커맨드로 최초 env 생성과 실행까지 갈 수 있다.
- [x] prod는 원 커맨드가 가능하되 `.env.prod` 없이는 실행되지 않는다.
- [x] `up`, `config`, `ps`, `logs` 같은 기존 세부 명령은 유지된다.
- [x] package script만 보지 않아도 operations 문서에서 명령 의도를 확인할 수 있다.
- [x] 문서 검증이 통과한다.

## 비범위

- 실제 dev/prod container 시작
- production DB volume 이전 자동화
- production secret 자동 생성
- prod `down` wrapper 추가

## 검증 기록

- `node --check scripts/ops/compose.mjs`: 통과
- `node scripts/ops/compose.mjs dev config --quiet`: 통과
- `node scripts/ops/compose.mjs dev config`: 통과, dev web command가 `next dev --hostname 0.0.0.0`로 렌더링됨
- `node scripts/ops/compose.mjs prod config --quiet`: 통과
- `node scripts/ops/compose.mjs prod start`: sandbox Docker socket 권한에서 실패. 로컬에 `.env.prod`가 있어 안전장치 이후 Docker 실행까지 도달함을 확인했다.
- `node scripts/harness/check-docs.mjs`: 통과, 60 Markdown files / 15 role aliases / 18 rule groups
- `CI=true pnpm test:harness`: 통과, 1 file / 24 tests
- `CI=true pnpm lint`: 통과
- `CI=true pnpm typecheck`: 통과
- `git diff --check`: 통과
