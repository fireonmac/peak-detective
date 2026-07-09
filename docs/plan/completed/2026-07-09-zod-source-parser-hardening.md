---
id: zod-source-parser-hardening
phase: 5
status: completed
created: 2026-07-09
completed: 2026-07-09
---

# Phase 5 — Zod Source Parser Hardening

## 배경

[Zod Contract Foundation](2026-07-09-zod-contract-foundation.md)에서 Zod를 runtime contract 표준으로 채택하고 core DTO, market strip cache/provider payload, insider-trades public DTO에 적용했다.

남은 위험은 기존 source parser 내부에 수동 reader와 타입 단언이 일부 남아 있다는 점이었다. 외부 응답 형식이 바뀌면 실패 상태로 정규화되기 전에 잘못된 값이 통과하거나, parser별 오류 메시지가 불균일해질 수 있다.

## 목표

현재 내부자·주요주주 표면에서 사용하는 외부 JSON 응답을 package 경계에서 Zod schema로 검증하고, 실패를 도메인 상태나 명시적 parse failure로 변환한다.

## 범위

- SEC EDGAR submissions JSON schema 적용
- OpenDART `elestock` JSON 응답 schema 적용
- SEC/OpenDART schema 실패 케이스 테스트 추가

## 변경 금지 범위

- source 의미 변경
- DB schema 변경
- 수집 대상 issuer/universe 변경
- UI 기능 추가
- market strip refresh 정책 변경
- FreeSIS, Twelve Data, Yahoo chart, DB `jsonb` metadata 경계 변경

## Acceptance

- [x] SEC submissions 응답은 `await response.json()` 직후 Zod schema를 통과한다.
- [x] OpenDART `elestock` 응답은 `await response.json()` 직후 Zod schema를 통과한다.
- [x] parser 실패는 throw 누락이나 silent null이 아니라 명시적 failure 또는 error 상태로 기록된다.
- [x] 기존 SEC/OpenDART 테스트가 schema 실패 케이스를 포함한다.

## 실행한 검증

- `CI=true pnpm --filter @peak-detective/insider-trades test`
- `CI=true pnpm --filter @peak-detective/insider-trades typecheck`
- `CI=true pnpm lint`
- `CI=true pnpm typecheck`
- `node scripts/harness/check-docs.mjs`
- `git diff --check`

## 결과

- `SecEdgarFilingProvider`가 SEC submissions JSON을 Zod schema로 검증한 뒤 최근 Form 4 후보를 읽는다.
- `createOpenDartElestockBoardService`가 OpenDART `elestock` JSON을 Zod schema로 검증한 뒤 board row를 만든다.
- schema mismatch는 SEC provider에서는 명시적 error로, OpenDART board에서는 실패 board 상태로 드러난다.
- FreeSIS는 현재 운영 scheduler나 화면에서 쓰지 않는 cli-only 후보라 이번 hardening 범위에서 제외했다.

## 남은 후속 작업

- `/insider-trades` SEC 화면을 저장된 DB row read path로 전환한다.
- FreeSIS, Twelve Data, Yahoo chart, DB `jsonb` metadata 경계는 실제 표면 연결 또는 별도 작업 단위가 잡힐 때 다룬다.
