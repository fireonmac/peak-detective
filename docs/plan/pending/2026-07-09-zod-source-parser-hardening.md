---
id: zod-source-parser-hardening
phase: 5
status: pending
created: 2026-07-09
---

# Phase 5 — Zod Source Parser Hardening

## 배경

[Zod Contract Foundation](../completed/2026-07-09-zod-contract-foundation.md)에서 Zod를 runtime contract 표준으로 채택하고 core DTO, market strip cache/provider payload, insider-trades public DTO에 적용했다.

남은 위험은 기존 source parser 내부에 수동 reader와 타입 단언이 아직 일부 남아 있다는 점이다. 외부 응답 형식이 바뀌면 실패 상태로 정규화되기 전에 잘못된 값이 통과하거나, parser별 오류 메시지가 불균일해질 수 있다.

## 목표

외부 source, 파일 JSON, DB JSON metadata를 package 경계에서 Zod schema로 검증하고, 실패를 도메인 상태나 명시적 parse failure로 변환한다.

## 범위

- SEC EDGAR submissions JSON schema 적용
- SEC Ownership XML 파싱 결과의 내부 DTO schema 적용
- OpenDART `elestock` JSON 응답 schema 적용
- Twelve Data legacy provider contract의 수동 reader 제거 또는 schema 보강
- Yahoo chart legacy baseline parser와 market strip parser 간 schema 중복 정리
- FreeSIS rows file JSON과 API response schema 적용
- DB repository에서 `jsonb` metadata를 `Record<string, unknown>`으로 단언하는 경계 검토

## 변경 금지 범위

- source 의미 변경
- DB schema 변경
- 수집 대상 issuer/universe 변경
- UI 기능 추가
- market strip refresh 정책 변경

## Acceptance

- [ ] 외부 JSON 응답은 `await response.json()` 직후 Zod schema를 통과한다.
- [ ] XML parser는 raw XML tree를 바로 public DTO로 신뢰하지 않고 schema-validated DTO를 반환한다.
- [ ] DB `jsonb` metadata read/write 경계는 schema 또는 명시적 unknown-safe wrapper를 통과한다.
- [ ] parser 실패는 throw 누락이나 silent null이 아니라 domain failure 상태로 기록된다.
- [ ] 기존 SEC/OpenDART/market-baseline/FreeSIS 테스트가 schema 실패 케이스를 포함한다.

## 선행 조건

- 현재 market strip 작업 단위가 커밋/PR로 분리되어 있을 것.
- source 의미를 바꾸지 않는 hardening 작업으로 수행할 것.

## 검증 후보

- `pnpm --filter @peak-detective/core typecheck`
- `pnpm --filter @peak-detective/market-baselines test`
- `pnpm --filter @peak-detective/market-baselines typecheck`
- `pnpm --filter @peak-detective/insider-trades test`
- `pnpm --filter @peak-detective/insider-trades typecheck`
- `pnpm --filter @peak-detective/jobs test`
- `pnpm --filter @peak-detective/jobs typecheck`
- `node scripts/harness/check-docs.mjs`
