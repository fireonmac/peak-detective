---
id: sec-insider-live-ingest-repair
phase: 5
status: completed
created: 2026-07-11
started: 2026-07-11
completed: 2026-07-11
---

# Phase 5 — SEC Insider Live Ingest Repair

## 작업 계약

- 작업 ID: sec-insider-live-ingest-repair
- 현재 Phase: Phase 5
- 통합 상태: 현재 checkout에서 Small 수리
- 목표: Nasdaq/SEC 내부자 거래가 로컬 화면에 비어 보이는 원인을 고치고, live SEC 단발 수집을 반복 가능한 dev ops 명령으로 제공하며, 화면의 표시 기간 기준을 사용자가 알 수 있게 한다.
- 관련 컨텍스트: `docs/development/operations.md#scheduler`, `apps/web/src/app/insider-trades/README.md`
- 허용 변경 범위: SEC EDGAR archive URL 조립, SEC 저장 read source 필터, live SEC ingest CLI와 dev ops wrapper, 저장 전광판 조회 window, 표시 기간 UI, 운영 문서, 관련 테스트
- 변경 금지 범위: 새 schema/migration, pg-boss 도입, retry engine, 화면 요청 중 SEC 직접 호출 재도입, fixture 데이터를 실제 화면 seed로 사용하는 방식
- 완료 조건:
  - [x] agent-filed Form 4 ownership XML이 issuer archive path에서 조회된다.
  - [x] SEC 화면 DB read path는 live `sec-edgar` source만 읽고 fixture source를 섞지 않는다.
  - [x] `pnpm ops:dev:job insider-trades-sec`로 로컬 dev DB에 live SEC 데이터를 한 번 수집할 수 있다.
  - [x] operations 문서가 fixture가 아닌 live SEC 단발 수집 명령을 안내한다.
  - [x] 엑슨모빌처럼 최근 Form 4가 드문 issuer도 현재 전광판 조회 window에 포함된다.
  - [x] 화면 표 상단에 거래일 기준 표시 기간을 노출한다.
- 실행한 검증:
  - `pnpm --filter @peak-detective/insider-trades test -- sec-edgar-provider stored-sale-board-service`
  - `pnpm --filter @peak-detective/jobs exec vitest run test/create-scheduler-jobs.test.ts test/ingest-insider-trades.test.ts`
  - `pnpm --filter web test -- insider-trades`
  - `node scripts/harness/check-docs.mjs`
- 결정 변경: 없음. 기존 scheduler-managed data ingest 경계 안의 수리다.

## 원인

SEC company submissions의 Form 4 `accessionNumber` 앞 CIK가 항상 issuer CIK는 아니다. 기존 provider는 accession prefix CIK를 archive path로 사용했고, Alphabet, Meta, 일부 agent-filed filing에서 `https://www.sec.gov/Archives/edgar/data/{accession-prefix-cik}/...`가 404가 됐다. 실제 ownership XML은 issuer CIK archive path에 있었다.

또한 SEC 화면 read path가 source를 `sec-edgar`로 고정하지 않아 dev DB에 남은 `sec-edgar-fixture` row가 실제 화면 데이터처럼 섞일 수 있었다.

운영 흐름 측면에서는 dev scheduler가 기본 비활성인데 live SEC 단발 명령이 없고 fixture CLI만 노출돼, 로컬에서 실제 데이터를 채우려는 요청이 fixture/운영 상태 조사로 빗나가기 쉬웠다.

엑슨모빌(XOM)은 live SEC row가 저장돼 있었지만 최신 표시 대상 거래일이 2026-03-16이었다. 기존 화면 저장 조회는 사용자에게 보이지 않는 거래일 기준 최근 90일 window를 사용해, 2026-07-11 기준 XOM row가 정상 저장됐는데도 전광판에서는 빈 상태로 보였다. 표시 기간 기준도 UI에 없어서 사용자가 데이터 부재와 window 제외를 구분할 수 없었다.

## 구현 결과

- `SecEdgarFilingProvider`가 ownership XML URL을 issuer CIK archive path로 만든다.
- `secEdgarSource` 상수를 추가하고 SEC 화면 저장 조회가 `sec-edgar` source만 읽도록 고정했다.
- `packages/jobs`에 live SEC CLI `ingest-insider-trades:sec`를 추가했다.
- `pnpm ops:dev:job insider-trades-sec` wrapper를 추가하고 dev job 실행 시 scheduler image를 build하도록 했다.
- operations 문서에 live SEC 단발 수집 명령을 fixture command와 분리해 기록했다.
- 웹 전광판 저장 조회 window를 거래일 기준 최근 1년으로 넓히고, 표 하단에 `거래일 기준 최근 1년`과 조회 기간을 작은 meta로 표시한다.
- route 테스트 fixture에 XOM live 사례를 추가해 에너지 탭 XOM 필터가 빈 상태로 회귀하지 않게 했다.

## 검증 기록

- `pnpm --filter @peak-detective/insider-trades test -- sec-edgar-provider stored-sale-board-service`: 통과, 7 files / 22 tests
- `pnpm --filter @peak-detective/jobs exec vitest run test/create-scheduler-jobs.test.ts test/ingest-insider-trades.test.ts`: 통과, 2 files / 6 tests
- `pnpm --filter web test -- insider-trades`: 통과, 6 files / 21 tests
- `node scripts/harness/check-docs.mjs`: 통과, 65 Markdown files / 15 role aliases / 18 rule groups
- `pnpm --filter @peak-detective/insider-trades typecheck`: 통과
- `pnpm --filter @peak-detective/jobs typecheck`: 통과
- `pnpm --filter web typecheck`: 통과
- `pnpm --filter web build`: 통과. 샌드박스에서 Turbopack 내부 포트 바인딩 제한으로 실패 후 권한 상승 재실행 통과
- `pnpm ops:dev:job insider-trades-sec`: 통과. live SEC 수집 `attemptedFilingCount=112`, `processedFilingCount=112`, `storedTransactionCount=323`, `providerFailureCount=0`, `skippedFilingCount=0`
- 로컬 dev DB 확인: `sec-edgar-fixture` row 없음, `sec-edgar` transaction 323건
- 로컬 dev DB XOM 확인: `source=sec-edgar`, `issuer_cik=0000034088`, 최신 거래 `2026-03-16`, `Talley Darrin L`, `eligible_sale`
- 로컬 dev web 확인: `http://127.0.0.1:3001/insider-trades?theme=energy&ticker=XOM` HTML에 `거래일 기준 최근 1년 (2025년 7월 11일~2026년 7월 11일)`, `Talley Darrin L` 표시, `거래일 기준 최근 180일`과 빈 상태 미표시
- `git diff --check`: 통과
- `pnpm lint`: 통과
