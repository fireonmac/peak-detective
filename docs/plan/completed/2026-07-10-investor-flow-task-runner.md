---
id: investor-flow-task-runner
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Investor Flow Task Runner

## 배경

`@peak-detective/task-runner`는 외부 source 요청을 순차·제한 실행하기 위해 분리했다. 수급 수집은 pykrx를 통해 KRX 데이터를 조회하며, 현재 한 Python 실행 안에서 `순매수`, `매수`, `매도` section을 연속 호출한다.

수급 대상 시장과 lookback 기간이 늘면 외부 source 호출 수가 증가한다. 이번 작업은 수급 수집을 바로 대량 확장하지 않고, pykrx section 호출 경계를 task runner로 감싸 요청 간 delay, timeout, requestCount 기록을 명시한다.

## 작업 계약

- 작업 ID: investor-flow-task-runner
- 현재 Phase: Phase 5
- 통합 상태: `investor-flow-task-runner` 브랜치에서 Draft PR 예정
- 목표: pykrx 수급 provider가 section 단위 호출을 `@peak-detective/task-runner`로 순차 실행하도록 바꾼다.
- 허용 변경 범위: pykrx provider section 실행 분리, investor-flow request delay/timeout env wiring, provider/job tests, operations 문서
- 변경 금지 범위: 수급 전체 backfill 확장, 날짜별 durable queue/status table 추가, pg-boss 도입, web request path 외부 호출, pykrx 외 source 교체
- 완료 조건: 아래 완료 조건과 동일
- 실행할 검증: 아래 실행할 검증과 동일
- 결정 변경: 없음. D-028의 단일 scheduler 범위 안에서 source 호출 실행 경계만 정리한다.

## 완료 조건

- [x] pykrx provider가 `순매수`, `매수`, `매도` section 호출을 task runner로 순차 실행한다.
- [x] section 요청 delay와 timeout을 설정할 수 있다.
- [x] requestCount와 실패 metadata가 기존 job summary 경계에서 확인된다.
- [x] 수급 수집 대상 확대나 durable queue 구현을 섞지 않는다.
- [x] 관련 test와 operations 문서를 갱신한다.

## 실행할 검증

- `node scripts/harness/check-docs.mjs`
- `CI=true pnpm --filter @peak-detective/jobs typecheck`
- `CI=true pnpm --filter @peak-detective/jobs test`
- `git diff --check`

## 진행 기록

- 2026-07-10: `main`에서 수급 task-runner 적용 작업을 시작했다.
- 2026-07-10: pykrx provider의 `순매수`, `매수`, `매도` 호출을 task-runner section 작업으로 분리했다.
- 2026-07-10: scheduler env에 `INVESTOR_FLOW_INGEST_REQUEST_DELAY_MS`, `INVESTOR_FLOW_INGEST_REQUEST_TIMEOUT_MS`를 추가했다.
- 2026-07-10: 수급 대상 확대, 날짜별 queue, pg-boss 도입은 이번 범위에서 제외했다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/jobs typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/jobs exec vitest run test/pykrx-provider.test.ts`: 통과, 1 file / 2 tests
- `CI=true pnpm --filter @peak-detective/jobs test`: 통과, 14 files / 31 tests. 로컬 PostgreSQL integration 포함으로 승인 권한 실행
- `CI=true pnpm typecheck`: 통과
- `CI=true pnpm lint`: 통과
- `docker compose config`: 통과
- `node scripts/harness/check-docs.mjs`: 통과
- `git diff --check`: 통과
