---
id: phase-5-free-public-signals-v0
phase: 5
status: completed
updated: 2026-07-05
completed: 2026-07-05
---

# Phase 5 — 무료 공개 지표 전환 V0

## 작업 계약

- 작업 ID: `phase-5-free-public-signals-v0`
- 현재 Phase: Phase 5
- 목표: 국내 fixture·회색지대 데이터가 홈에 보이지 않게 정리하고, 홈을 SEC 내부자 매수·매도 전광판 V0로 좁힌 뒤 실제 SEC EDGAR live slice를 연결한다.
- 관련 컨텍스트: [@product](../../product/README.md#첫-시그니처-단서), [D-022](../../product/decisions.md#d-022-무료-공개-source-우선으로-홈을-재정비한다), [D-023](../../development/decisions.md#d-023-sec-전광판-v0는-서버-캐시-live-slice로-먼저-검증한다), [홈 README](../../../apps/web/src/app/README.md), [수급 손바뀜 보류 계획](../pending/2026-07-09-investor-flow-v0.md)
- 허용 변경 범위: `apps/web/src/app`, `apps/web/test`, `docs/plan/roadmap.md`, `docs/development/decisions.md`, `docs/product/README.md`, `docs/development/architecture.md`, `docs/plan`, `packages/insider-trades`, `packages/jobs/src/insider-trades`, `packages/market-baselines/src/index.ts`
- 변경 금지 범위: 실제 EIA·CFTC·FRED adapter 구현, DB schema, scheduler, paid API 연동, 점수화, 가격 고점 근접도 결합, 종목 검색·상세·차트, 투자 추천 문구
- 완료 조건: 홈에서 국내 빚투·수급 chart surface와 fixture API가 사라지고, SEC 내부자 매수·매도 전광판이 실제 SEC Form 4 매수·매도 행 또는 실패·빈 상태를 표시한다.
- 실행할 검증: `node scripts/harness/check-docs.mjs`, `../../node_modules/.bin/vitest run` in `apps/web`, `./node_modules/.bin/tsc --noEmit` in `apps/web`, `./node_modules/.bin/eslint` in `apps/web`, `../../node_modules/.bin/vitest run` in `packages/insider-trades`, `./node_modules/.bin/tsc --noEmit` in `packages/insider-trades`, `../../node_modules/.bin/vitest run` in `packages/jobs`, `./node_modules/.bin/tsc --noEmit` in `packages/jobs`, `./node_modules/.bin/next build` in `apps/web`

## 결정 배경

`KOSPI 빚투 매물 지도`와 `KOSPI 수급 손바뀜 지도`는 사용자가 `누가 지금 독박을 쓰고 있는가`, `빚투가 실제 매물로 바뀌는가`를 상상하게 만드는 좋은 제품 질문이었다.

하지만 구현 source가 다음 문제를 갖는다.

- Yahoo Finance 가격 데이터는 비공식 사용에 가까워 국내 상업 서비스의 핵심 source로 두기 어렵다.
- FreeSIS, KRX, FnGuide, Koscom 계열 데이터는 화면 확인과 의미 검증에는 유용하지만 재표시·상업 이용 조건을 별도 확인해야 한다.
- fixture 데이터를 실제 화면처럼 올리면 사용자가 실제 데이터로 오해할 수 있다.

따라서 홈은 다시 비우고, 무료 공개 source로 재표시 가능한 지표부터 올린다.

## 이번 작업 결과

- 홈을 `내부자 매수·매도 전광판` V0로 바꾼다.
- 홈에서 국내 빚투·수급 chart surface와 route handler를 제거한다.
- `investor-flow` fixture domain 구현은 삭제하고, 제품 의미와 source 조사 기록은 pending plan으로 보존한다.
- 과거 `margin-call-pressure` domain 모델과 완료 계획은 보존하되 홈에는 노출하지 않는다.
- EIA, CFTC, FRED 후보 설명은 홈에서 내리고 문서에만 보존한다.
- `packages/insider-trades`에 SEC EDGAR submissions/Ownership XML provider와 전광판 DTO service를 추가한다.
- 홈은 D-023에 따라 15분 서버 프로세스 캐시를 둔 live SEC slice를 사용한다.

## 다음 후보

- SEC EDGAR 내부자 거래: 미국 공개 원문 기반 내부자 매수·매도 전광판 후보
- EIA 원유 재고: 이벤트형 재고 안전권 시각화 후보. 홈에서는 보류
- CFTC COT 포지션: 주체별 선물 포지셔닝 쏠림 후보. 홈에서는 보류
- FRED 거시 스트레스: 금리·신용·유동성 보조 맥락 후보. 홈에서는 보류

각 후보는 실제 구현 전에 source 이용 조건, attribution, cache 가능 범위, 갱신 주기, 결측 상태를 별도 계획에 기록한다.

## 완료 기준

- [x] 홈이 차트나 국내 fixture API를 호출하지 않음
- [x] 삭제한 국내 surface와 보류 이유가 홈 README에 기록됨
- [x] 제품·결정·로드맵 문서가 무료 공개 source 전환을 가리킴
- [x] 수급 손바뀜 계획이 active가 아니라 pending 상태로 보존됨
- [x] 관련 테스트와 문서 링크 검증이 통과함
- [x] 홈이 SEC 내부자 매수·매도 전광판 하나만 보여줌
- [x] SEC EDGAR live provider와 전광판 DTO service가 network stub 테스트로 검증됨

## 검증 기록

- `node scripts/harness/check-docs.mjs`: 통과
- `../../node_modules/.bin/vitest run` in `apps/web`: 통과, 5 files / 10 tests
- `./node_modules/.bin/tsc --noEmit` in `apps/web`: 통과
- `./node_modules/.bin/eslint` in `apps/web`: 통과
- `../../node_modules/.bin/vitest run` in `packages/insider-trades`: 통과, 4 files / 11 tests
- `./node_modules/.bin/tsc --noEmit` in `packages/insider-trades`: 통과
- `../../node_modules/.bin/vitest run` in `packages/jobs`: 통과, 7 files / 14 tests. 로컬 PostgreSQL 통합 테스트가 있어 권한 상승 후 실행했다.
- `./node_modules/.bin/tsc --noEmit` in `packages/jobs`: 통과
- `./node_modules/.bin/next build` in `apps/web`: 통과. 샌드박스에서는 Turbopack 내부 port bind가 `EPERM`으로 막혀 권한 상승 후 재실행했다.
- 브라우저 수동 확인: `http://127.0.0.1:3001/`에서 단일 전광판 surface, `고점탐정`, `SEC Form 4 insider sale tape`, `SEC 연결됨`, 테마 탭, Form 4 매수·매도 행과 SEC 원문 링크 노출 확인. 설명형 page shell 문구, `EIA 원유 재고`, `KOSPI 시장 압력 지도` 미노출 확인. 모바일 390px 폭에서는 전광판이 깨지지 않고 760px table을 가로 스크롤로 유지하는 것 확인.
- 2026-07-05 빈 상태 보정: GOOGL 필터처럼 표시할 거래가 없을 때 원장 행을 만들지 않고 표 영역의 짧은 빈 상태로 분리했다. `pnpm --filter web test`, `pnpm --filter web typecheck`, `pnpm --filter web lint`, `node scripts/harness/check-docs.mjs`, `git diff --check` 통과. 브라우저에서 `http://127.0.0.1:3001/?theme=ai-platforms&ticker=GOOGL` 확인 결과 데이터 row 0개, `거래일 --` 미노출.
- 2026-07-05 조회 fan-out 축소: live SEC direct 조회 단계에서는 `전체` 감시 대상 칩을 제거하고, 테마 탭도 각 테마의 기본 issuer 단일 조회로 이동하게 바꿨다. 테마 전체 조회는 DB/ingest 기반 전환 뒤 재검토한다.

참고: `pnpm --filter @peak-detective/web ...`는 package name이 `web`이라 매칭되지 않았다. `pnpm` wrapper는 의존성 상태 점검 중 registry 접근과 modules purge 확인에서 막혀 package-local binary로 검증했다.
