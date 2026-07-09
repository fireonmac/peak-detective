---
id: investor-flow-web-read-boundary
phase: 5
status: completed
created: 2026-07-09
started: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — Investor Flow Web Read Boundary

## 배경

`/investor-flows` 화면은 저장된 PostgreSQL 수급 데이터를 읽어 일간·주간·월간 차트를 만든다. 작업 시작 전 데이터 흐름 자체는 사용자 요청 중 외부 provider를 호출하지 않는 방향과 맞았지만, 화면 경로의 data loader가 `createPool`, `createDbClient`, `DrizzleInvestorFlowObservationRepository`를 직접 조립했다.

이는 동작상 문제는 아니지만, `web` route-local 코드가 storage 구현체를 직접 알게 되어 Application Service 경계가 약해진다. 같은 종류의 read model이 늘어나면 화면마다 DB 조립 방식과 오류 처리 방식이 흩어질 수 있다.

## 목표

수급 화면의 read path를 `RSC -> Application Service -> Repository contract -> DB implementation` 흐름으로 정리한다. 화면은 수급 board를 요청하고, service가 기간 집계와 navigation model을 만든다.

## 범위

- 수급 board 조회 application service 추가 또는 기존 data loader의 service 계층 분리
- `InvestorFlowObservationRepository` contract에 맞춘 의존성 주입
- `/investor-flows` RSC가 Drizzle 구현체와 pool 생성 세부사항을 직접 알지 않도록 정리
- 일간·주간·월간 집계, 이전·다음 navigation, 빈 상태와 실패 상태 보존
- 현재 UI와 URL query contract 유지

## 변경 금지 범위

- 수급 DB schema 변경
- pykrx 수집 정책 변경
- scheduler job 등록 방식 변경
- UI 디자인 개편
- 코스닥 탭 구현

## Acceptance

- [x] `apps/web/src/app/investor-flows`의 화면 컴포넌트와 route-local data file이 Drizzle 구현체를 직접 import하지 않는다.
- [x] 수급 board service는 repository contract로 테스트할 수 있다.
- [x] 기존 일간·주간·월간 차트 데이터와 navigation href가 유지된다.
- [x] DB 조회 실패와 저장 데이터 없음 상태가 기존 화면 의미를 유지한다.
- [x] 수급 화면 테스트 또는 service unit test가 read model 변환을 검증한다.

## 작업 계약

- 작업 ID: `investor-flow-web-read-boundary`
- 현재 Phase: Phase 5
- 통합 상태: `main` 최신화 후 `investor-flow-web-read-boundary` 브랜치
- 목표: `/investor-flows` read path를 route-local DB 조립에서 application service와 repository contract 기반으로 정리한다.
- 관련 컨텍스트: `@roadmap`, `@plans`, `@agent-playbook`, `@code`, `@testing`, route README
- 허용 변경 범위: `packages/investor-flows` board service, web app-level DB adapter, route-local data facade, 관련 테스트·문서
- 변경 금지 범위: DB schema, pykrx 수집 정책, scheduler 등록, UI 디자인 개편, 코스닥 탭 구현
- 완료 조건: Acceptance 충족, deterministic gate 통과, 계획과 roadmap 갱신
- 실행할 검증: `pnpm --filter @peak-detective/investor-flows test`, `pnpm --filter @peak-detective/investor-flows typecheck`, `pnpm --filter web test -- investor-flows`, `pnpm --filter web typecheck`, `node scripts/harness/check-docs.mjs`
- 결정 변경: 없음

## 선행 조건

- 현재 SEC scheduler 작업이 PR로 분리되어 있을 것.
- 수급 데이터 수집 job과 저장 schema는 이미 동작하는 상태일 것.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/investor-flows test`
- `CI=true pnpm --filter @peak-detective/investor-flows typecheck`
- `CI=true pnpm --filter web test -- investor-flows`
- `CI=true pnpm --filter web typecheck`
- `CI=true pnpm lint`
- `CI=true pnpm typecheck`
- `node scripts/harness/check-docs.mjs`
- `git diff --check`

## 결과

- `packages/investor-flows`에 `createInvestorFlowBoardService`를 추가해 일간·주간·월간 집계와 navigation model을 repository contract 기반으로 생성한다.
- route-local `apps/web/src/app/investor-flows/_lib/data.ts`는 board 조회 facade와 type export만 담당한다.
- `apps/web/src/app/_lib/investor-flow-board.ts`가 Postgres pool과 Drizzle repository 구현체 조립을 담당한다.
- route README에 RSC, application service, repository implementation 경계를 실제 구조에 맞게 기록했다.

## 남은 후속 작업

- Market strip web read boundary 정리를 별도 pending 계획에서 진행한다.
