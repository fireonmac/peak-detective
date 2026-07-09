---
id: investor-flow-pagination
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Investor Flow Pagination

## 작업 계약

- 작업 ID: `2026-07-10-investor-flow-pagination`
- 현재 Phase: Phase 5
- 통합 상태: `investor-flow-pagination` 브랜치, PR 생성
- 목표: DB에 장기 수급 데이터가 저장되어도 `/investor-flows` 화면이 전체 기간을 한 번에 읽지 않고 선택한 기간과 offset에 해당하는 페이지 범위만 조회한다.
- 관련 컨텍스트: `packages/investor-flows`, `packages/db`, `docs/plan/completed/2026-07-10-investor-flow-kosdaq.md`
- 허용 변경 범위: investor flow board service, investor flow repository contract와 Drizzle 구현체, 관련 테스트, 완료 계획 기록
- 변경 금지 범위: DB schema 변경, pykrx 수집 정책 변경, UI 디자인 변경, scheduler cadence 변경
- 완료 조건: 450일 고정 조회 제한을 제거하면서도 전체 수급 데이터를 한 번에 읽지 않고, 과거 페이지 이동 가능성과 bounded query 동작이 테스트로 고정된다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, `CI=true pnpm --filter @peak-detective/investor-flows test`, `CI=true pnpm --dir packages/jobs exec vitest run test/ingest-investor-flows.test.ts`, `CI=true pnpm typecheck`, `git diff --check origin/main...HEAD`
- 결정 변경: 없음

## 구현 메모

- `InvestorFlowObservationRepository`에 최신 수급 관측일 조회 메서드를 추가했다.
- board service는 최신 관측일을 기준으로 daily, weekly, monthly 페이지 날짜 범위를 계산하고 해당 범위만 조회한다.
- 이전 페이지 링크 표시도 이전 페이지 전체 범위 조회 대신 현재 페이지 시작일 직전의 최신 관측일 존재 여부로 판단한다.
- 날짜 계산은 UTC 기준 day, week, month helper로 분리해 월말 일수 차이와 주 시작 경계를 고정했다.

## Acceptance

- [x] 최신 페이지가 수집 지연 때문에 비지 않도록 DB의 최신 관측일을 기준으로 페이지 범위를 잡는다.
- [x] 화면 페이지 데이터는 선택한 period와 offset에 해당하는 bounded date range만 조회한다.
- [x] 이전 페이지 존재 여부는 전체 과거 범위 조회 없이 단일 최신 관측일 조회로 판단한다.
- [x] 2025년 4월 이전 같은 과거 월간 페이지로 이동할 수 있다.
- [x] 변경 범위 검증이 통과하고 실제 결과가 기록된다.

## 실행 기록

### 2026-07-10 — 구현

- 사용자 확인 중 UI가 2025년 4월 이전으로 이동하지 못하는 원인을 조사했다.
- 기존 board service가 오늘 기준 450일 범위만 조회한 뒤 메모리에서 페이지를 자르는 구조임을 확인했다.
- 450일 제한 제거만으로는 장기 DB 전체 조회 위험이 있어, 기간별 페이지 범위를 먼저 계산하고 해당 범위만 repository에서 읽도록 변경했다.
- review 후속으로 이전 페이지 존재 확인을 이전 페이지 범위 전체 조회에서 단일 최신 관측일 조회로 줄였다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/investor-flows test`: 통과
- `CI=true pnpm --dir packages/jobs exec vitest run test/ingest-investor-flows.test.ts`: 통과
- `CI=true pnpm typecheck`: 통과
- `node scripts/harness/check-docs.mjs`: 통과, 52 Markdown files / 15 role aliases / 18 rule groups
- `git diff --check origin/main...HEAD`: 통과

## 남은 위험

- 실제 운영 DB에서 장기 데이터와 UI를 함께 확인하는 브라우저 smoke는 실행하지 않았다. 이번 검증은 board service 단위 테스트와 typecheck 중심이다.

## Pre-commit Review

- 목표 달성: 과거 페이지 이동 제한을 제거하면서도 전체 수급 데이터를 한 번에 조회하지 않는 bounded query 구조로 변경했다.
- 경계/유연성: storage 구현은 repository contract 뒤에 유지하고, Drizzle 구현체에는 최신 관측일 조회만 추가했다.
- 선언성/가독성: 기간별 날짜 계산과 navigation 판단을 helper로 분리했다.
- 테스트/검증: 과거 월간 페이지와 실제 조회 범위, 최신일 조회 호출을 테스트로 확인했다.
- 운영 위험/문서 정합성: 완료 계획 문서를 추가해 implementation PR 하네스 요구사항을 충족한다.
