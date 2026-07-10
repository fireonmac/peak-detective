---
id: task-runner-package
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — Task Runner Package

## 배경

OpenDART와 SEC 수집은 같은 순차 실행 helper를 사용한다. 이 helper는 item 순차 실행, delay, timeout, AbortSignal, 부분 실패 집계만 담당하며 insider trade 도메인 타입에 의존하지 않는다.

현재 helper는 처음 필요해진 `packages/insider-trades`에 남아 있다. 이후 KRX/pykrx 수급, Yahoo/market-strip 같은 외부 source 수집에도 같은 실행 제어가 필요해질 수 있으므로, 다음 적용 전에 도메인 무관 task execution primitive로 위치를 정리한다.

## 작업 계약

- 작업 ID: task-runner-package
- 현재 Phase: Phase 5
- 통합 상태: `task-runner-package` 브랜치에서 Draft PR 예정
- 목표: `runSequentialTasks`를 `@peak-detective/task-runner`로 이동하고 기존 SEC/OpenDART 동작을 보존한다.
- 허용 변경 범위: task-runner 패키지 신설, sequential task runner 이동, insider-trades import/dependency 교체, 관련 문서와 plan 갱신
- 변경 금지 범위: 수급/pykrx 적용, retry/backoff 추가, queue/status table 추가, pg-boss 선행 작업, env parser 이동
- 완료 조건: 아래 완료 조건과 동일
- 실행할 검증: 아래 실행할 검증과 동일
- 결정 변경: 없음. `utils` 패키지가 아니라 책임이 분명한 task execution primitive 패키지로 제한한다.

## 완료 조건

- [x] `@peak-detective/task-runner` 패키지가 순수 TypeScript task execution helper만 노출한다.
- [x] `runSequentialTasks`가 task-runner 패키지로 이동하고 기존 insider-trades 호출부가 새 import를 사용한다.
- [x] `packages/insider-trades`가 실행 helper 때문에 자체 내부 파일을 소유하지 않는다.
- [x] 수급/pykrx 적용은 별도 후속으로 남기고 이번 작업에서 동작을 확장하지 않는다.
- [x] 문서가 책임 없는 utils 패키지가 아닌 task execution primitive 경계를 설명한다.

## 실행할 검증

- `node scripts/harness/check-docs.mjs`
- `CI=true pnpm --filter @peak-detective/task-runner typecheck`
- `CI=true pnpm --filter @peak-detective/task-runner test`
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
- `CI=true pnpm --filter @peak-detective/insider-trades test`
- `git diff --check`

## 진행 기록

- 2026-07-10: `main`에서 task runner helper 이동 작업을 시작했다.
- 2026-07-10: `@peak-detective/task-runner` 패키지를 추가하고 `runSequentialTasks`를 이동했다.
- 2026-07-10: OpenDART/SEC provider import를 task-runner 패키지로 교체하고 `insider-trades` dependency를 갱신했다.
- 2026-07-10: 수급/pykrx 적용과 env parser 이동은 이번 범위에서 제외했다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/task-runner typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/task-runner test`: 통과, 1 file / 3 tests
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/insider-trades test`: 통과, 8 files / 25 tests
- `CI=true pnpm typecheck`: 통과
- `CI=true pnpm lint`: 통과
- `node scripts/harness/check-docs.mjs`: 통과
- `git diff --check`: 통과
