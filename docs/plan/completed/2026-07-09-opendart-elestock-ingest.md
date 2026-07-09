---
id: opendart-elestock-ingest
phase: 5
status: completed
created: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — OpenDART Elestock Ingest

## 배경

`/insider-trades`의 미국 SEC 경로는 scheduler가 수집해 PostgreSQL에 저장한 row를 읽는 방향으로 정리됐다. 반면 한국 반도체 탭은 아직 Next.js 요청 중 OpenDART `elestock.json`을 직접 호출하고 15분 process cache로 완충한다.

공개 배포와 반복 트래픽을 고려하면 OpenDART도 화면 요청 경계가 아니라 scheduler 수집 경계에서 처리해야 한다. 이번 작업은 화면 read path 전환 전 단계로, OpenDART 임원·주요주주 소유보고를 하루 1회 recent-window로 수집해 기존 내부자 거래 저장소에 upsert할 수 있게 만든다.

## 목표

OpenDART `elestock.json` 수집을 `insider-trades` 도메인 정규화와 `jobs` scheduler handler로 분리하고, `insider-trades:ingest-opendart-elestock` job이 PostgreSQL에 idempotent upsert하도록 만든다.

## 범위

- OpenDART elestock source 응답을 내부자·주요주주 보유 증감 row로 정규화하는 도메인 함수 추가
- 기존 `source_filings` / `insider_transactions` 저장 계약에 OpenDART row를 저장하는 job handler 추가
- CLI와 scheduler registry에 `insider-trades:ingest-opendart-elestock` 등록
- env, docker compose, operations 문서에 OpenDART 수집 job 추가
- OpenDART 한국 반도체 대상 universe는 현재 화면의 삼성전자, SK하이닉스 기준으로 시작
- 관련 unit/job 테스트 추가

## 변경 금지 범위

- `/insider-trades` 한국 탭의 web read path 전환
- DB schema migration
- OpenDART 원문 보고서 상세 파싱
- 화면 UI/문구 변경
- SEC 수집 의미 변경
- scheduler 엔진 구조 변경

## Acceptance

- [x] web request path에 남은 OpenDART 임시 경로는 유지하되, operations 문서에서 후속 전환 대상으로 명확히 남긴다.
- [x] OpenDART 수집 logic은 `packages/insider-trades` 도메인 정규화와 `packages/jobs` handler/CLI 조립으로 분리된다.
- [x] `insider-trades:ingest-opendart-elestock`가 scheduler job 목록에 등록된다.
- [x] OpenDART row는 `source_filings` / `insider_transactions`에 idempotent upsert된다.
- [x] API key 없음, OpenDART 빈 응답, source 실패가 job result에 명확히 반영된다.
- [x] 테스트는 network stub으로 고정하고 실제 OpenDART 호출을 하지 않는다.

## 작업 계약

- 작업 ID: `opendart-elestock-ingest`
- 현재 Phase: Phase 5
- 통합 상태: `opendart-elestock-ingest` 브랜치
- 목표: OpenDART 한국 반도체 임원·주요주주 소유보고를 scheduler-managed Postgres ingest로 추가한다.
- 관련 컨텍스트: `docs/product/decisions.md#d-024-한국-반도체-전광판은-opendart-임원주요주주-소유보고로-시작한다`, `apps/web/src/app/insider-trades/README.md`, `docs/development/operations.md#scheduler`, `packages/jobs/README.md`
- 허용 변경 범위: insider-trades 도메인 정규화, jobs handler/CLI/scheduler registration, env/operations 문서, 테스트
- 변경 금지 범위: web read path 전환, DB schema migration, UI 변경
- 완료 조건: Acceptance 충족, 변경 범위 검증 통과, pre-commit-review 기록, 완료 계획과 roadmap 갱신
- 실행할 검증: `pnpm --filter @peak-detective/insider-trades test`, `pnpm --filter @peak-detective/jobs test`, `pnpm --filter @peak-detective/jobs typecheck`, `node scripts/harness/check-docs.mjs`, 필요 시 `CI=true pnpm harness:verify`
- 결정 변경: 없음

## 진행 로그

- 2026-07-09: 사용자 지시에 따라 active 계획을 생성하고 작업 범위를 OpenDART 수집 저장 job으로 확정했다.
- 2026-07-09: `packages/insider-trades`에 OpenDART `elestock.json` provider client와 repository input 정규화를 추가했다.
- 2026-07-09: `packages/jobs`에 `insider-trades:ingest-opendart-elestock` handler, CLI, scheduler registry 등록을 추가했다.
- 2026-07-09: Compose scheduler env, operations inventory, insider-trades README에 OpenDART 저장 수집 job과 후속 web read path 전환을 기록했다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/insider-trades test` — 통과
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck` — 통과
- `CI=true pnpm --filter @peak-detective/jobs typecheck` — 통과
- `CI=true pnpm exec vitest run test/ingest-opendart-elestock.test.ts test/create-scheduler-jobs.test.ts` (`packages/jobs`) — 통과
- `git diff --check` — 통과
- `node scripts/harness/check-docs.mjs` — 통과
- `CI=true pnpm harness:verify` — sandbox 밖 실행 통과. sandbox 내부에서는 PostgreSQL localhost 접근 제한으로 DB integration 단계가 실패했다.

## Pre-commit Review

- 목표 달성: OpenDART `elestock.json`을 scheduler-managed Postgres ingest로 저장하는 handler, CLI, registry 등록이 추가됐다.
- 경계/유연성: source 호출과 저장 DTO 정규화는 `insider-trades`가 맡고, job 실행·run 기록·env 조립은 `jobs`가 맡는다.
- 선언성/가독성: job profile에 domain/source/storage/cadence가 드러나며, operations inventory에서 임시 web read path와 저장 수집 job을 분리했다.
- 테스트/검증: domain test, jobs targeted test, typecheck, 전체 harness를 통과했다.
- 운영 위험/문서 정합성: OpenDART API key 미설정은 failed job으로 기록된다. 한국 탭의 request-time OpenDART 호출은 아직 남아 있으며 후속 pending으로 분리했다.

## 결과

- `insider-trades:ingest-opendart-elestock` job이 하루 1회 KST 기준으로 OpenDART 임원·주요주주 소유보고를 수집할 수 있다.
- 수집 row는 기존 `source_filings` / `insider_transactions` 저장 계약에 `opendart-elestock` source로 upsert된다.
- `/insider-trades` 한국 탭 DB read path 전환은 다음 작업으로 남긴다.
