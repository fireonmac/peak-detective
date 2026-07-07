---
id: phase-3-first-data-vertical-slice
phase: 3
status: completed
updated: 2026-06-25
completed: 2026-06-25
---

# Phase 3 — 첫 데이터 세로 슬라이스

## 목표

첫 외부 데이터 흐름을 provider adapter 뒤에 숨기고, Job에서 PostgreSQL에 저장한 뒤 Application Service와 RSC가 DB 조회 모델만 읽도록 만든다.

## 관련 컨텍스트

- [@architecture](../../development/architecture.md): 외부 소스 수집 경계, Application Service, RSC 조회 흐름
- [@decisions](../../development/decisions.md): 초기 API와 provider 도입 Gate
- [@playbook](../../agent/playbook.md): Job, Repository, UI 변경 검증 기준
- [@design](../../development/design.md): 데이터 상태와 첫 화면 표현

## 허용 변경 범위

- `packages/core/**`
- `packages/db/**`
- `packages/jobs/**`
- `packages/market-baselines/**`
- `packages/insider-trades/**`
- `apps/web/**`
- 외부 데이터 fixture와 adapter test
- root package, workspace, CI 설정
- `docs/plan/roadmap.md`
- 이 실행 계획

PWA, push, 다중 지표 점수, 장기 캐시·queue·Hono 도입은 변경하지 않는다.

## Acceptance

- [x] provider 응답을 런타임 검증하고 adapter 출력 DTO로 정규화함
- [x] timeout, HTTP 오류, rate limit, 빈 응답을 도메인 상태로 다룸
- [x] source 관측 시각, 저장 시각, freshness 상태를 분리함
- [x] Job 실행이 `job_runs`에 성공·부분 성공·실패와 처리량을 기록함
- [x] 중복 실행이 observation 중복 저장을 만들지 않음
- [x] Application Service가 Repository interface만 통해 조회함
- [x] RSC 카드가 DB 조회 모델을 표시하고 외부 provider를 직접 호출하지 않음
- [x] 실패·지연·빈 상태와 모바일·데스크톱 표시를 검증함
- [x] 30일 sparkline/history 조회 계약과 카드 표현 범위를 확정함
- [x] 첫 과열 단서 카드 후보와 데이터 수집 경계를 확정함
- [x] SEC Form 4 fixture와 Ownership XML parser contract를 구현함
- [x] 내부자 거래 source filing/transaction DB schema와 Repository 계약을 구현함
- [x] 내부자 거래 fixture ingestion Job을 Repository에 연결함
- [x] 저장된 내부자 거래를 Application Service와 RSC 카드에 연결함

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

외부 provider 호출은 fixture와 adapter contract test로 먼저 고정하고, 실제 provider 연결은 이용 조건과 rate limit를 확인한 뒤 별도 결과로 기록한다.

## 진행 로그

### 2026-06-24

- 상태: 계획 생성
- 선행 조건: Phase 2 PostgreSQL·Drizzle·Repository foundation 완료
- 다음: 첫 provider 후보와 기준선 카드 범위를 확정하고 adapter contract부터 구현

### 2026-06-25

- 상태: adapter contract 구현
- 범위: `@peak-detective/market-baselines` 패키지 추가, 홈 기준선 6개 범위 고정, Twelve Data 후보 mapping과 quote 정규화 provider contract test 추가
- Provider 후보: Twelve Data. 공식 pricing 기준 Basic plan은 무료, 8 API credits/minute와 800/day 제한을 제공하므로 첫 fixture contract와 개발 검증 후보로 둔다. 실제 provider 호출은 API key, 이용 조건, 지수·상품 symbol 접근 가능성 확인 뒤 Job 단계에서 연결한다.
- 검증: `pnpm install --lockfile-only --offline` 통과, `pnpm --filter @peak-detective/market-baselines typecheck` 통과, `pnpm --filter @peak-detective/market-baselines test` 통과
- 다음: `packages/jobs`에 `ingest-market-baselines` 실행기를 만들고 adapter DTO를 `IndicatorObservationRepository` upsert 입력으로 연결한다.
- 명확화: provider contract는 독립 `contracts` 패키지가 아니라 `market-baselines` 경계 안에 둔다. 계약은 artifact가 아니라 시장 기준선 provider 교체 경계의 일부다.
- 후속 문서화: 새 package나 public contract 작업은 artifact 종류가 아니라 소유 기능·외부 경계 기준으로 배치하도록 `@architecture`와 `@playbook`에 기준을 추가한다.

### 2026-06-25 — Job runner

- 상태: `ingest-market-baselines` CLI runner 구현
- 범위: `@peak-detective/jobs` 패키지 추가, `JobRunRepository` 계약과 Drizzle 구현 추가, fixture provider로 adapter DTO를 `IndicatorObservationRepository` upsert 입력에 연결
- 검증: `pnpm --filter @peak-detective/jobs typecheck` 통과, `pnpm --filter @peak-detective/jobs test` 통과. Integration test는 실제 PostgreSQL에 migration 후 같은 기준선 2개를 두 번 실행해 observation 2개와 job run 2개를 확인했다.
- 다음: Application Service가 market baseline 조회 모델을 Repository interface로 읽도록 만들고, RSC 기준선 카드가 DB 조회 모델만 사용하게 연결한다.

### 2026-06-25 — Job runner review fixes

- 상태: 리뷰 반영
- 범위: provider 응답 symbol과 요청 symbol 불일치 검증 추가, fixture CLI를 `ingest-market-baselines:fixture`로 명시, Job metadata provider 값을 mapping에서 유도
- 검증: `pnpm --filter @peak-detective/market-baselines typecheck` 통과, `pnpm --filter @peak-detective/market-baselines test` 통과, `pnpm --filter @peak-detective/jobs typecheck` 통과, `pnpm --filter @peak-detective/jobs test` 통과, 테스트 DB 대상 `pnpm --filter @peak-detective/jobs ingest-market-baselines:fixture` 통과

### 2026-06-25 — Application Service와 RSC 기준선 카드

- 상태: 조회 세로 슬라이스 연결
- 범위: `@peak-detective/market-baselines`에 Repository interface 기반 board Application Service 추가, `apps/web` 홈 RSC를 Drizzle Repository 조회 모델에 연결, DB 미연결 fallback board 추가, Next가 workspace TS source package를 빌드하도록 web 설정과 TS source import 해석을 정렬
- 검증: `pnpm install --frozen-lockfile` 통과, `pnpm --filter @peak-detective/market-baselines typecheck` 통과, `pnpm --filter @peak-detective/market-baselines test` 통과, `pnpm --filter web typecheck` 통과, `pnpm --filter web test` 통과, `pnpm --filter @peak-detective/jobs typecheck` 통과, `pnpm --filter @peak-detective/jobs test` 통과, `pnpm --filter web lint` 통과, `pnpm --filter web build` 통과, `pnpm typecheck` 통과, `pnpm test` 통과, `pnpm lint` 통과, `pnpm harness:verify` 통과
- 비고: sandbox 안에서는 PostgreSQL integration test가 `localhost:55432` 접근 `EPERM`으로 실패하고 Next/Turbopack build가 worker port binding 권한으로 실패해 권한 있는 실행으로 재검증했다.
- 다음: 실패·지연·빈 상태가 카드 UI에서 의도대로 보이는지 확인하고 모바일·데스크톱 표시를 검증한다.

### 2026-06-25 — 기준선 카드 상태와 반응형 검증

- 상태: 상태 UI 검증 완료
- 범위: 기준선 카드 presenter를 테스트 가능한 컴포넌트로 분리하고 delayed, stale, missing, failed 문구와 반응형 grid contract를 component test로 고정
- 자동 검증: `pnpm --filter web test` 통과, `pnpm --filter web typecheck` 통과, `pnpm --filter web lint` 통과
- 수동 검증: in-app browser에서 `http://localhost:3000/`을 390x844 viewport로 확인해 첫 줄 2개, 1280x800 viewport로 확인해 첫 줄 6개와 가로 overflow 없음, browser console error 없음
- 다음: 30일 sparkline/history 조회 계약과 카드 표현 범위를 확정한다.

### 2026-06-25 — 기준선 30일 sparkline/history

- 상태: 조회 계약과 카드 표현 범위 확정
- 범위: `MarketBaselineBoardItem`에 30일 sparkline point를 추가하고 `IndicatorObservationRepository.findIndicatorObservationsInRange`로 조회, 카드에는 history가 2개 이상이면 SVG sparkline을 표시하고 부족하면 `30일 흐름 없음`으로 표시
- 검증: `pnpm --filter @peak-detective/market-baselines typecheck` 통과, `pnpm --filter @peak-detective/market-baselines test` 통과, `pnpm --filter web typecheck` 통과, `pnpm --filter web test` 통과, `pnpm --filter web lint` 통과
- 수동 확인: in-app browser에서 현재 dev DB 기준 카드 6개와 `30일 흐름 없음` fallback, 가로 overflow 없음, browser console error 없음 확인
- 다음: 첫 과열 단서 카드 후보와 데이터 수집 경계를 확정한다.

### 2026-06-25 — 첫 과열 단서 후보와 수집 경계

- 상태: 후보와 수집 경계 확정
- 후보: `내부자는 탈출 중인가?` 내부자 매도 레이더. v0 issuer는 NVIDIA, AMD, Broadcom, Micron, Intel.
- 수집 경계: SEC `data.sec.gov/submissions/CIK##########.json`에서 Form 4/Form 4/A 제출 목록을 증분 탐색하고, Archives 하위 Ownership XML을 파싱 정본으로 사용한다. HTML index와 filing text는 XML 위치 확인과 감사 링크 보존에만 사용한다.
- 운영 경계: 인증/API key 없는 공개 EDGAR 데이터만 사용, 제품명과 연락처가 포함된 `User-Agent` 전송, SEC Fair Access 기준인 초당 10회보다 낮은 Job 내부 rate limit 적용, 사용자 요청 중 SEC 직접 호출 금지.
- 검증: SEC 공식 [Accessing EDGAR Data](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data)와 [EDGAR Application Programming Interfaces](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) 문서 확인, `node scripts/harness/check-docs.mjs` 통과
- 다음: SEC Form 4 fixture와 Ownership XML parser contract를 구현한다.

### 2026-06-25 — SEC Form 4 parser contract

- 상태: fixture 기반 parser contract 구현
- 범위: `@peak-detective/insider-trades` 패키지 추가, SEC Ownership XML fixture 추가, issuer·reporting owner·footnote·non-derivative transaction 파싱, 적격 매도 `S`, 제외 거래 `F`·`M`, 내부자 매수 반대 증거 `P`, 10b5-1 각주 기반 planned status 판정 테스트
- 검증: `pnpm --filter @peak-detective/insider-trades typecheck` 통과, `pnpm --filter @peak-detective/insider-trades test` 통과
- 다음: 내부자 거래 source filing/transaction DB schema와 Repository 계약을 구현한다.

### 2026-06-25 — 내부자 거래 저장 계약

- 상태: DB schema와 Repository contract 구현
- 범위: `source_filings`, `insider_transactions` Drizzle schema와 SQL migration 추가, `InsiderTransactionRepository` core 계약 추가, Drizzle 구현에서 source/accession과 filing/transaction idempotent upsert 및 issuer/date/category 조회 지원
- 검증: `pnpm --filter @peak-detective/core typecheck` 통과, `pnpm --filter @peak-detective/core test` 통과, `pnpm --filter @peak-detective/db typecheck` 통과, `pnpm --filter @peak-detective/db test` 통과
- 다음: 내부자 거래 fixture ingestion Job을 parser와 Repository에 연결한다.

### 2026-06-25 — 내부자 거래 fixture Job

- 상태: fixture ingestion Job과 CLI runner 구현
- 범위: `@peak-detective/jobs`에 `ingest-insider-trades` Job 추가, SEC Ownership XML fixture provider 추가, parser 결과를 `InsiderTransactionRepository` 입력으로 변환, `job_runs` 성공·부분 성공·실패 metadata 기록, PostgreSQL integration test에 advisory lock을 추가해 병렬 실행 간섭 방지
- 검증: `pnpm --filter @peak-detective/jobs typecheck` 통과, `pnpm --filter @peak-detective/jobs test` 통과, `pnpm --filter @peak-detective/db test` 통과, 테스트 DB 대상 `DATABASE_URL=postgres://peak:peak@localhost:55432/peak_detective_test pnpm --filter @peak-detective/jobs ingest-insider-trades:fixture` 통과
- 다음: 저장된 내부자 거래를 Application Service와 RSC 카드에 연결한다.

### 2026-06-25 — 내부자 거래 RSC 카드

- 상태: 첫 데이터 세로 슬라이스 완료
- 범위: `@peak-detective/insider-trades`에 Repository 기반 radar Application Service 추가, `apps/web` 홈 RSC에 Drizzle Repository 조회와 내부자 거래 카드 연결, DB 실패 fallback과 새 신고 없음 상태 표현, parser fixture를 source package SSOT로 승격
- 자동 검증: `pnpm --filter @peak-detective/insider-trades typecheck` 통과, `pnpm --filter @peak-detective/insider-trades test` 통과, `pnpm --filter web typecheck` 통과, `pnpm --filter web test` 통과, `pnpm --filter web lint` 통과, `pnpm --filter web build` 통과
- 수동 확인: dev DB에 fixture를 저장한 뒤 in-app browser에서 `http://localhost:3000/` 확인. 데스크톱과 390x844 viewport 모두 내부자 거래 카드, 반대 증거, `매매 신호 아님` 문구 표시, 가로 overflow 없음, browser console error 없음
- 다음: Phase 4 디자인 기반 작업을 시작한다.

## 결과

완료. 첫 시장 기준선과 첫 과열 단서가 모두 fixture 기반 수집 Job → PostgreSQL → Repository → Application Service → RSC 카드 흐름으로 연결됐다.
