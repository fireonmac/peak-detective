---
id: opendart-board-dead-code
phase: 5
status: completed
created: 2026-07-10
started: 2026-07-10
completed: 2026-07-10
---

# Phase 5 — OpenDART Board Dead Code Cleanup

## 배경

#36 이후 OpenDART 한국 탭의 web runtime은 외부 API를 직접 호출하지 않고 저장 DB를 조회한다. `dart-elestock-source.ts`와 repository input 변환은 scheduler ingest에서 계속 필요하지만, `dart-elestock-board-service.ts`는 OpenDART live fetch 결과를 즉시 board row로 바꾸던 이전 read path다.

## 작업 계약

- 작업 ID: opendart-board-dead-code
- 현재 Phase: Phase 5
- 통합 상태: `main`에서 직접 커밋 및 push
- 목표: 더 이상 production read path에서 사용하지 않는 OpenDART live-fetch board service와 전용 테스트를 제거한다.
- 허용 변경 범위: dead code 삭제, barrel export 정리, web test fixture를 stored board service 기반으로 갱신
- 변경 금지 범위: OpenDART scheduler ingest source/client 삭제, DB schema 변경, 새로운 수집 대상 확장
- 결정 변경: 없음. 기존 DB read path 결정을 코드에 맞게 정리한다.

## 완료 조건

- [x] `createOpenDartElestockBoardService` 참조가 제거된다.
- [x] web test fixture가 production과 같은 stored board service 경계를 사용한다.
- [x] OpenDART scheduler ingest에 필요한 `dart-elestock-source.ts`, `dart-elestock-repository-input.ts`는 유지한다.
- [x] 관련 테스트와 repo gate가 통과한다.

## 검증 기록

- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`: 통과
- `CI=true pnpm --filter @peak-detective/insider-trades test`: 통과, 7 files / 21 tests
- `CI=true pnpm --filter web typecheck`: 통과
- `CI=true pnpm --filter web exec vitest run src/app/insider-trades/page.test.tsx`: 통과, 1 file / 5 tests
- `CI=true pnpm lint`: 통과
- `CI=true pnpm typecheck`: 통과
- `node scripts/harness/check-docs.mjs`: 통과
- `git diff --check`: 통과
