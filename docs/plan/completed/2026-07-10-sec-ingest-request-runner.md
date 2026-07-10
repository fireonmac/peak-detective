---
id: sec-ingest-request-runner
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — SEC Ingest Request Runner

## 배경

OpenDART `elestock.json` 수집은 provider 내부에서 순차 실행 helper를 사용해 issuer별 요청을 직렬화하고 delay, timeout, 부분 실패 집계를 적용한다. SEC EDGAR provider도 여러 issuer의 submissions JSON과 ownership XML을 순차 조회하지만, 현재는 provider 내부 수동 loop와 `delay()` helper만 사용한다.

SEC도 같은 실행 helper를 쓰면 timeout, AbortSignal, 부분 실패 기록을 통일할 수 있다. 다만 현재 SEC 동작은 submissions JSON 실패를 provider 전체 실패로 올리고, 개별 ownership XML 실패는 조용히 skip한다. 따라서 이 작업은 단순 코드 중복 제거가 아니라 실패 의미와 job metadata를 함께 정리하는 후속 작업으로 다룬다.

## 목표

`SecEdgarFilingProvider`가 OpenDART와 같은 순차 실행 helper 경계를 사용하되, 기존 SEC 수집 의미를 의도적으로 보존하거나 변경 사항을 명확히 기록한다.

## 작업 계약

- 작업 ID: sec-ingest-request-runner
- 현재 Phase: Phase 5
- 통합 상태: `sec-ingest-request-runner` 브랜치에서 Draft PR 예정
- 목표: SEC EDGAR 수집도 OpenDART와 같은 순차 실행 helper 경계를 사용해 timeout, AbortSignal, issuer별 실패 기록을 갖추고, pg-boss 전환과 충돌하는 queue성 상태를 만들지 않는다.
- 관련 컨텍스트: `docs/development/decisions.md#d-028--초기-scheduler는-단일-컨테이너와-실행-기록까지만-직접-구현한다`, `docs/development/operations.md#scheduler`, `packages/insider-trades/README.md`
- 허용 변경 범위: SEC provider issuer별 순차 실행, request timeout 옵션, SEC ingest summary metadata, 관련 tests와 operations 문서
- 변경 금지 범위: pg-boss 도입, 자체 queue/status table 추가, retry/backoff engine 구현, dead-letter queue 구현, web request path 외부 API 호출 재도입, SEC 전체 backfill 범위 확장
- 완료 조건: 아래 완료 조건과 동일
- 실행할 검증: 아래 실행할 검증과 동일
- 결정 변경: 없음. D-028의 범위 안에서 queue가 아닌 provider 실행 경계를 정리한다.

## 허용 변경 범위

- `SecEdgarFilingProvider` issuer별 submissions JSON 요청에 `runSequentialTasks` 적용
- SEC ownership XML 요청에 timeout과 AbortSignal 전달
- SEC provider/job summary의 issuer별 실패 metadata 추가 또는 기존 skip 의미 보존 테스트
- SEC request delay와 timeout env/config 필요성 검토
- 관련 unit/job 테스트와 operations 문서 갱신

## 변경 금지 범위

- pg-boss 도입
- 자체 queue/status table 추가
- retry/backoff engine, dead-letter queue 구현
- web request path 외부 API 호출 재도입
- SEC 전체 backfill 또는 historical crawl 범위 확장

## 완료 조건

- [x] SEC provider가 issuer 처리 단위에서 순차 실행 helper를 사용한다.
- [x] SEC submissions JSON 실패와 ownership XML 실패의 의미가 테스트로 고정된다.
- [x] timeout/AbortSignal 동작이 fixture 테스트로 검증된다.
- [x] job metadata에서 SEC 대상 수, 요청 수, 처리 수, 실패 수를 확인할 수 있다.
- [x] D-028의 pg-boss 재검토 경계와 충돌하는 queue성 상태를 만들지 않는다.

## 실행할 검증

- `node scripts/harness/check-docs.mjs`
- `CI=true pnpm --filter @peak-detective/insider-trades test`
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`
- `CI=true pnpm --filter @peak-detective/jobs typecheck`
- `git diff --check`

## 남은 질문

- SEC submissions JSON 실패는 issuer 단위 provider failure로 낮춘다. 한 issuer 실패가 전체 SEC job을 실패시키지 않게 하되, 모두 실패하면 job은 failed가 된다.
- ownership XML 404/일시 실패는 기존처럼 저장 대상에서 제외한다. 다만 skipped XML count와 filing-level failure metadata를 남겨 조용한 누락을 줄인다.

## 진행 기록

- 2026-07-10: `main`이 PR #37까지 반영된 깨끗한 상태임을 확인하고, pending 계획을 active로 승격했다.
- 2026-07-10: `SecEdgarFilingProvider`가 issuer와 ownership XML 후보를 `runSequentialTasks`로 순차 처리하도록 변경했다.
- 2026-07-10: submissions JSON 실패는 issuer-level provider failure로 기록하고, ownership XML 실패는 기존처럼 저장 대상에서 제외하되 skipped filing metadata에 남기도록 했다.
- 2026-07-10: SEC request timeout env와 provider/job metadata, 관련 tests와 operations 문서를 갱신했다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/insider-trades test`: 통과, 8 files / 25 tests
- `CI=true pnpm --filter @peak-detective/jobs test`: 통과, 13 files / 29 tests. 로컬 PostgreSQL integration 포함으로 승인 권한 실행
- `docker compose config`: 통과
- `git diff --check`: 통과
- `CI=true pnpm lint`: 통과
