---
id: investor-flow-kosdaq
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — KOSDAQ Investor Flows

## 작업 계약

- 작업 ID: `2026-07-10-investor-flow-kosdaq`
- 현재 Phase: Phase 5
- 통합 상태: detached worktree에서 진행, PR 생성 전
- 목표: 이미 구현된 `/investor-flows` KOSPI 수급 구조를 따라 KOSDAQ 시장 수급 조회와 화면 선택을 추가한다.
- 관련 컨텍스트: `apps/web/src/app/investor-flows/README.md`, `docs/development/operations.md`, `docs/development/decisions.md#d-027--krx-수급-수집은-서버-job-전용-저빈도-adapter로-제한한다`
- 허용 변경 범위: `/investor-flows` route-local 문서와 UI, `packages/investor-flows` board service와 테스트, 필요한 jobs/scheduler 문서와 테스트
- 변경 금지 범위: DB schema 변경, pykrx source 정책 변경, 투자자 트랙 추가, 종목·업종 drill-down, 외부 provider 신규 도입
- 완료 조건: 코스피 기본값은 유지하면서 코스닥 탭/쿼리 선택으로 같은 일간·주간·월간 보드를 조회하고, KOSPI/KOSDAQ 각각의 navigation href와 empty/error message가 올바르게 분리된다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, `CI=true pnpm --filter @peak-detective/investor-flows test`, `CI=true pnpm --filter @peak-detective/investor-flows typecheck`, `CI=true pnpm --filter web test -- investor-flows`, `CI=true pnpm --filter web typecheck`, `CI=true pnpm --dir packages/jobs exec vitest run test/create-scheduler-jobs.test.ts test/ingest-investor-flows.test.ts`
- 결정 변경: 개발 결정

## 구현 메모

- KOSPI를 기본 market으로 유지한다.
- `market=KOSDAQ` query를 추가하고, 기본 KOSPI query는 기존 `/investor-flows` URL을 유지한다.
- 수집 CLI는 이미 `KOSDAQ` 값을 허용한다.
- scheduler는 `KOSPI`와 `KOSDAQ`를 같은 profile의 시장별 별도 job으로 등록한다.

## Acceptance

- [x] route-local README가 KOSPI 기본값과 KOSDAQ 탭 확장을 설명한다.
- [x] board service가 `KOSPI | KOSDAQ` market 입력을 받고 repository 조회, navigation href, 상태 문구에 반영한다.
- [x] web UI가 시장 탭을 렌더하고 선택 시장을 board service에 전달한다.
- [x] jobs/scheduler 문서와 관련 테스트가 KOSDAQ 확장 가능성을 명확히 보존한다.
- [x] 변경 범위 검증이 통과하고 실제 결과가 기록된다.

## 실행 기록

### 2026-07-10 — 시작

- 사용자 요청: `investor-flows`의 KOSPI 구현과 동일 구조로 KOSDAQ 부분을 추가하되 문서 작성부터 시작한다.
- 라우팅: `project-context` skill, 문서 지도, roadmap 현재 상태, agent playbook, route-local README, 운영 문서와 KRX 수급 결정 기록을 확인했다.
- 범위 판단: DB schema와 ingestion provider는 이미 `KOSDAQ` market contract를 허용하므로, 이번 작업은 board read path, 시장별 scheduler job, 화면 선택 확장으로 제한한다.

### 2026-07-10 — 구현

- `/investor-flows` route-local README에 코스닥 탭 계약과 KOSPI/KOSDAQ 수동 수집 방법을 기록했다.
- `packages/investor-flows` board service가 market 입력을 받아 repository query, market tabs, period options, range navigation href, missing/failure 상태에 반영하도록 확장했다.
- web route가 `market=KOSDAQ` query를 parse하고, board component가 코스피·코스닥 market tab links를 렌더하도록 변경했다.
- scheduler가 `INVESTOR_FLOW_INGEST_MARKETS=KOSPI,KOSDAQ` 목록을 읽어 `investor-flows:ingest-kospi`, `investor-flows:ingest-kosdaq` job을 별도로 등록하도록 변경했다.
- 개발 결정 D-029에 시장별 수급 job 확장 결정을 기록했고, operations 문서와 `.env.example`, Compose env를 복수 market 기준으로 갱신했다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/investor-flows test`: 통과, 2 files / 6 tests
- `CI=true pnpm --filter @peak-detective/investor-flows typecheck`: 통과
- `CI=true pnpm --dir packages/jobs exec vitest run test/create-scheduler-jobs.test.ts test/ingest-investor-flows.test.ts`: 통과, 2 files / 3 tests
- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm --filter web test -- investor-flows`: 통과, 6 files / 19 tests
- `CI=true pnpm --filter web typecheck`: 통과
- `node scripts/harness/check-docs.mjs`: 통과, 49 Markdown files / 15 role aliases / 18 rule groups
- `docker compose config`: 통과
- `git diff --check`: 통과
- `CI=true pnpm lint`: 통과

## 남은 위험

- 실제 pykrx/KRX 로그인 세션으로 KOSDAQ live 수집 smoke는 실행하지 않았다. 이번 작업은 기존 accepted-risk source와 provider contract 안에서 시장별 read path와 scheduler 등록을 확장했다.

## Pre-commit Review

- 목표 달성: KOSPI 기본값은 유지하고 `market=KOSDAQ` 조회, 탭 링크, period/range navigation, missing/failure 상태를 KOSDAQ까지 확장했다.
- 경계/유연성: DB schema와 provider parser는 건드리지 않고 기존 `InvestorFlowObservationRepository`와 scheduler job profile 안에서 시장만 확장했다.
- 선언성/가독성: board service가 market/period href model을 만들고 UI는 그 model을 렌더한다. 직접 입력한 `market=kosdaq`도 KOSDAQ으로 해석하도록 URL 경계를 보강했다.
- 테스트/검증: board service, jobs fixture/scheduler, web component 테스트와 typecheck, lint, docs harness, Compose config를 통과했다.
- 운영 위험/문서 정합성: D-029와 operations 문서에 시장별 job 결정을 기록했다. 남은 위험은 실제 pykrx KOSDAQ live smoke 미실행이다.
