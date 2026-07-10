---
id: sec-ingest-request-runner
phase: 5
status: pending
created: 2026-07-10
---

# Phase 5 — SEC Ingest Request Runner

## 배경

OpenDART `elestock.json` 수집은 provider 내부에서 순차 실행 helper를 사용해 issuer별 요청을 직렬화하고 delay, timeout, 부분 실패 집계를 적용한다. SEC EDGAR provider도 여러 issuer의 submissions JSON과 ownership XML을 순차 조회하지만, 현재는 provider 내부 수동 loop와 `delay()` helper만 사용한다.

SEC도 같은 실행 helper를 쓰면 timeout, AbortSignal, 부분 실패 기록을 통일할 수 있다. 다만 현재 SEC 동작은 submissions JSON 실패를 provider 전체 실패로 올리고, 개별 ownership XML 실패는 조용히 skip한다. 따라서 이 작업은 단순 코드 중복 제거가 아니라 실패 의미와 job metadata를 함께 정리하는 후속 작업으로 다룬다.

## 목표

`SecEdgarFilingProvider`가 OpenDART와 같은 순차 실행 helper 경계를 사용하되, 기존 SEC 수집 의미를 의도적으로 보존하거나 변경 사항을 명확히 기록한다.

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

- [ ] SEC provider가 issuer 처리 단위에서 순차 실행 helper를 사용한다.
- [ ] SEC submissions JSON 실패와 ownership XML 실패의 의미가 테스트로 고정된다.
- [ ] timeout/AbortSignal 동작이 fixture 테스트로 검증된다.
- [ ] job metadata에서 SEC 대상 수, 요청 수, 처리 수, 실패 수를 확인할 수 있다.
- [ ] D-028의 pg-boss 재검토 경계와 충돌하는 queue성 상태를 만들지 않는다.

## 실행할 검증

- `node scripts/harness/check-docs.mjs`
- `CI=true pnpm --filter @peak-detective/insider-trades test`
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`
- `CI=true pnpm --filter @peak-detective/jobs typecheck`
- `git diff --check`

## 남은 질문

- SEC submissions JSON 실패를 issuer 단위 partial failure로 낮출지, 현재처럼 provider 전체 실패로 유지할지 결정해야 한다.
- ownership XML 404/일시 실패를 계속 skip할지, issuer/file-level failure metadata에 남길지 결정해야 한다.
