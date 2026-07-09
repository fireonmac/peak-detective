---
id: insider-trades-db-read-path
phase: 5
status: completed
created: 2026-07-09
started: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — Insider Trades DB Read Path

## 배경

SEC 내부자 거래는 scheduler job으로 PostgreSQL에 저장하는 방향으로 이동 중이다. 하지만 작업 시작 전 `/insider-trades` 화면의 미국 테마는 Next.js 서버에서 `SecEdgarFilingProvider`를 직접 만들고 15분 프로세스 캐시로 SEC를 읽는 임시 경로를 사용했다.

이 임시 경로는 제품 감각 검증을 위해 허용한 예외지만, 공개 배포와 반복 트래픽 전에는 제거해야 한다. 사용자가 화면을 볼 때 외부 SEC EDGAR를 직접 호출하면 rate limit, 장애, 응답시간 문제가 화면 read path로 전파된다.

## 목표

미국 내부자 매수·매도 화면을 scheduler가 저장한 `source_filings`와 `insider_transactions` 기반 DB 조회로 전환한다. 웹은 외부 provider를 모르고, 저장된 최근 거래 read model만 읽는다.

## 범위

- `InsiderTransactionRepository` 조회 결과를 board DTO로 변환하는 read service 추가
- `/insider-trades` 미국 테마에서 `SecEdgarFilingProvider` 직접 조립 제거
- SEC provider 직접 호출과 15분 process cache 제거 또는 테스트 전용 fixture 경로로 축소
- 저장 데이터 없음, stale, 수집 실패 힌트 등 사용자 표시 상태 정의
- 기존 한국 OpenDART 임시 경로와의 분리 유지

## 변경 금지 범위

- SEC parser 의미 변경
- SEC 수집 대상 issuer 확장
- OpenDART 저장 수집 구현
- 내부자 화면 대규모 UI 개편
- DB migration 추가

## Acceptance

- [x] 미국 내부자 테마의 production read path가 `SecEdgarFilingProvider`를 import하지 않는다.
- [x] 화면은 저장된 `source_filings`와 `insider_transactions` 기준으로 최근 매수·매도 행을 표시한다.
- [x] 저장 데이터가 없을 때 외부 SEC를 fallback 호출하지 않는다.
- [x] 기존 fixture 기반 테스트는 유지되며 DB read model 변환 테스트가 추가된다.
- [x] 문서에서 임시 SEC request-time 경로가 제거되었거나 남은 예외가 명확히 축소된다.

## 작업 계약

- 작업 ID: `insider-trades-db-read-path`
- 현재 Phase: Phase 5
- 통합 상태: `main` 최신화 후 `insider-trades-db-read-path` 브랜치
- 목표: `/insider-trades` 미국 테마의 production read path를 SEC request-time provider에서 PostgreSQL read model로 전환한다.
- 관련 컨텍스트: `@roadmap`, `@plans`, `@agent-playbook`, `@code`, `@testing`, route README
- 허용 변경 범위: core repository read contract, Drizzle repository joined read, insider-trades board read service, web data 조립, 관련 테스트·문서
- 변경 금지 범위: DB migration, SEC parser 의미 변경, SEC issuer 확장, OpenDART 저장 수집, 내부자 화면 대규모 UI 개편
- 완료 조건: Acceptance 충족, deterministic gate 통과, 계획과 roadmap 갱신
- 실행할 검증: `pnpm --filter @peak-detective/core test`, `pnpm --filter @peak-detective/insider-trades test`, `pnpm --filter @peak-detective/db test`, `pnpm --filter web test -- insider-trades`, `pnpm --filter web typecheck`, `node scripts/harness/check-docs.mjs`
- 결정 변경: 없음

## 선행 조건

- `insider-trades:ingest-sec` scheduler job이 PR로 분리되어 있을 것.
- 운영 환경에 `SEC_USER_AGENT`와 scheduler 실행 경로가 준비되어 있을 것.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/core test`
- `CI=true pnpm --filter @peak-detective/core typecheck`
- `CI=true pnpm --filter @peak-detective/insider-trades test`
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
- `CI=true pnpm --filter @peak-detective/db typecheck`
- `CI=true pnpm --filter @peak-detective/db test`
  - sandbox에서는 localhost PostgreSQL 연결 `EPERM`으로 실패했고, 권한 상승 재실행에서 통과했다.
- `CI=true pnpm --filter @peak-detective/jobs typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`
  - sandbox에서는 localhost PostgreSQL 연결 `EPERM`으로 integration 2건이 실패했고, 권한 상승 재실행에서 통과했다.
- `CI=true pnpm --filter web test -- insider-trades`
- `CI=true pnpm --filter web test -- foundation`
- `CI=true pnpm --filter web typecheck`
- `CI=true pnpm lint`
- `CI=true pnpm typecheck`
- `git diff --check`

## 결과

- `InsiderTransactionRepository`에 `findInsiderTransactionsWithFilings` read contract를 추가해 board가 필요한 filing metadata를 DB에서 함께 읽을 수 있게 했다.
- `DrizzleInsiderTransactionRepository`가 `source_filings`와 `insider_transactions` join read model을 반환한다.
- `createStoredInsiderSaleBoardService`가 저장된 SEC 거래 row를 기존 `InsiderSaleBoard` DTO로 변환한다.
- `/insider-trades` 미국 SEC 테마는 `SecEdgarFilingProvider`와 15분 process cache를 쓰지 않고 PostgreSQL read model을 읽는다.
- 한국 OpenDART 임시 request-time 조회와 15분 process cache는 이번 범위 밖이라 유지했다.

## 남은 후속 작업

- OpenDART 한국 임원·주요주주 경로도 별도 작업에서 저장 수집/read model로 전환할지 판단한다.
- 남은 web read boundary 후보는 별도 pending 계획에서 진행한다.
