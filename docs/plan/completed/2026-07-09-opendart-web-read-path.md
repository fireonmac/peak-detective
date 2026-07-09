---
id: opendart-web-read-path
phase: 5
status: completed
created: 2026-07-09
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — OpenDART Web Read Path

## 배경

OpenDART 임원·주요주주 소유보고는 `insider-trades:ingest-opendart-elestock` scheduler job으로 PostgreSQL에 저장할 수 있게 됐다. 그러나 작업 시작 전 `/insider-trades` 한국 반도체 탭은 화면 요청 중 OpenDART `elestock.json`을 직접 호출하고 15분 process cache로 완충했다.

공개 배포 전에는 웹 요청 경계에서 외부 API 호출을 제거하고, 화면은 scheduler가 저장한 마지막 정상 데이터를 읽어야 한다.

## 목표

`/insider-trades` 한국 반도체 탭을 OpenDART request-time 호출에서 PostgreSQL read path로 전환한다.

## 범위

- 한국 반도체 탭이 `source_filings` / `insider_transactions`의 `opendart-elestock` row를 읽도록 전환
- 기존 board row 표현과 summary 의미를 가능한 유지
- OpenDART API key를 web runtime 필수값에서 제거
- request-time 15분 process cache 제거
- 관련 README와 operations 문서 갱신
- web read path 테스트 추가·수정

## 변경 금지 범위

- OpenDART 수집 job cadence 변경
- DB schema migration
- 한국 반도체 universe 확장
- SEC 탭 의미 변경
- UI 디자인 개편

## Acceptance

- [x] `/insider-trades` 한국 탭 production request path가 OpenDART 외부 API를 직접 호출하지 않는다.
- [x] 한국 탭은 `opendart-elestock` source로 저장된 DB row를 읽어 기존 board row에 매핑한다.
- [x] 저장 데이터가 없으면 화면 상태가 명확히 표현된다.
- [x] web runtime에서 `OPENDART_API_KEY`가 필요하지 않다.
- [x] 관련 테스트는 network stub 없이 DB/read repository 경계로 검증한다.

## 작업 계약

- 목표: `/insider-trades` 한국 탭의 OpenDART request-time 호출을 제거하고 저장 DB read path로 전환한다.
- 허용 변경 범위: web read path, 필요한 insider-trades read service/repository 계약, 관련 테스트와 README/operations/plan 기록.
- 완료 조건: Acceptance 전체 충족, deterministic 검증 통과, 실행 결과를 completed plan에 기록.
- 검증 명령: `node scripts/harness/check-docs.mjs`, 관련 package `typecheck/test`, web read path 테스트.

## 구현 기록

- `InsiderTransactionQuery`에 optional `source` 필터를 추가하고 Drizzle repository join query에 반영했다.
- 저장 board service가 source, board id, status/source label을 옵션으로 받을 수 있게 확장했다.
- OpenDART 저장 row의 `metadata.ownerRole`을 board row의 관계자 직책에 우선 사용한다.
- `/insider-trades` 한국 탭 production path에서 `createOpenDartElestockBoardService`, `process.env.OPENDART_API_KEY`, 15분 process cache를 제거했다.
- web Compose environment에서 `OPENDART_API_KEY` 주입을 제거했다. OpenDART API key는 scheduler/CLI 수집 경계에만 남는다.
- operations, architecture, route README를 저장 DB read path 기준으로 갱신했다.

## 검증

- `CI=true pnpm --filter @peak-detective/insider-trades test` — 통과
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck` — 통과
- `CI=true pnpm --filter @peak-detective/db typecheck` — 통과
- `CI=true pnpm --filter @peak-detective/db test` — 통과
- `CI=true pnpm --filter @peak-detective/core typecheck` — 통과
- `CI=true pnpm --filter @peak-detective/core test` — 통과
- `CI=true pnpm --filter web typecheck` — 통과
- `CI=true pnpm --filter web test` — 통과

## 남은 위험

- OpenDART 저장 row의 신선도 threshold와 job staleness alert는 운영 환경 분리 및 scheduler monitoring 작업에서 `job_status` 기준으로 다룬다.
- 실제 운영 데이터 표시는 scheduler가 `insider-trades:ingest-opendart-elestock`를 정상 실행해 저장 row를 만든 뒤 확인해야 한다.
