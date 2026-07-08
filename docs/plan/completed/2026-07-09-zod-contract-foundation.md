---
id: zod-contract-foundation
phase: 5
status: completed
completed: 2026-07-09
---

# Phase 5 — Zod Contract Foundation

## 작업 계약

- 작업 ID: `zod-contract-foundation`
- 현재 Phase: Phase 5
- 통합 상태: `market-strip-v0` 브랜치의 market strip 작업 단위 위에서 contract hardening
- 목표: 프로젝트 contract의 표준 runtime schema로 Zod를 도입하고, 현재 외부/cache 경계에 직접 닿는 market strip DTO부터 실제 schema 검증을 적용한다.
- 관련 컨텍스트: [시스템 기준](../../../docs/development/architecture.md), [코드 배치 기준](../../../docs/development/code.md), [Market Strip Responsibility Split](2026-07-09-market-strip-responsibility-split.md)
- 허용 변경 범위: `packages/core`, `packages/market-baselines`, `packages/insider-trades` dependency, market strip schema/cache/provider parser, 관련 테스트, 결정 기록, roadmap
- 변경 금지 범위: SEC/OpenDART/XML parser 내부 대규모 재작성, DB schema 변경, source 변경, cache TTL 변경, UI 기능 추가
- 완료 조건: Zod가 contract package에 도입되고, core public DTO와 market strip snapshot/cache/provider payload가 schema 기반 타입/검증을 갖는다.
- 결정 변경: [D-026](../../../docs/development/decisions.md#d-026--runtime-contract-validation은-zod를-표준으로-둔다)

## 결과

- `@peak-detective/core`, `@peak-detective/market-baselines`, `@peak-detective/insider-trades`에 Zod를 도입했다.
- `@peak-detective/core` public DTO는 Zod schema와 `z.infer` 타입으로 정의한다.
- market strip item/snapshot/point contract와 cache snapshot parse가 Zod schema를 사용한다.
- market strip Yahoo/Coinbase provider payload는 Zod schema mismatch를 실패 series로 변환한다.
- `insider-trades`의 filing/radar/sale board public DTO와 SEC enum contract에 Zod schema를 추가하고, radar/sale board 반환 DTO는 schema parse를 거친다.
- SEC/OpenDART/XML parser 내부의 수동 reader 전체 재작성은 후속 작업으로 남겼다.

## Acceptance

- [x] Zod 도입 결정이 개발 결정 기록에 남아 있음
- [x] `@peak-detective/core` public DTO가 Zod schema와 `z.infer` 타입으로 정의됨
- [x] market strip contract/cache snapshot이 Zod schema로 serialize/parse 됨
- [x] Yahoo/Coinbase market strip provider payload가 Zod schema parse를 거침
- [x] SEC/OpenDART 등 나머지 source parser의 zod 전환 범위가 후속 작업으로 남음
- [x] 관련 검증이 통과함

## 검증 기록

- `pnpm --filter @peak-detective/core typecheck` 통과
- `pnpm --filter @peak-detective/market-baselines typecheck` 통과
- `pnpm --filter @peak-detective/market-baselines test` 통과: 5 files, 17 tests
- `pnpm --filter @peak-detective/insider-trades typecheck` 통과
- `pnpm --filter @peak-detective/insider-trades test` 통과: 5 files, 13 tests
- `pnpm --filter web typecheck` 통과
- `pnpm --filter web test` 통과: 4 files, 17 tests
- `pnpm --filter web lint` 통과
- `pnpm --filter @peak-detective/jobs typecheck` 통과
- `pnpm --filter @peak-detective/jobs exec vitest run test/warm-market-strip.test.ts` 통과: 1 file, 3 tests
- `pnpm --filter @peak-detective/jobs test` 통과: 8 files, 17 tests
- `pnpm --filter web build` 통과
- `node scripts/harness/check-docs.mjs` 통과: 41 Markdown files, 15 role aliases, 14 rule groups
