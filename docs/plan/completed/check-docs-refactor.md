---
id: check-docs-refactor
status: completed
updated: 2026-06-25
completed: 2026-06-25
---

# check-docs 리팩토링

## 목표

`scripts/harness/check-docs.mjs`의 단일 CLI와 rule 배열은 유지하면서, roadmap/plan lifecycle, Markdown heading/section, failure reporting 같은 순수 helper 경계를 더 선명하게 나눈다.

## 관련 컨텍스트

- [@harness](../../agent/harness.md): 문서 구조 검사와 결정적 Gate
- [@playbook](../../agent/playbook.md): 문서 변경 검증 기준
- [@git-conventions](../../development/git.md): 커밋과 PR 규칙
- [@review-conventions](../../development/review.md): 에이전트 리뷰 기준

## 허용 변경 범위

- `scripts/harness/check-docs.mjs`
- `scripts/harness/check-docs.test.mjs`
- 필요한 경우 하네스 관련 문서

제품 코드, 앱 UI, DB, Job, provider, Phase 4 디자인 구현은 변경하지 않는다.

## Acceptance

- [x] roadmap/plan lifecycle 파싱 helper와 rule 책임이 분리됨
- [x] Markdown heading/section helper가 테스트 가능한 순수 함수로 유지됨
- [x] failure reporting 흐름이 현재보다 읽기 쉬워짐
- [x] `rules/*.mjs`, class runner, config schema, plugin 구조 도입 여부를 보류 또는 채택 근거와 함께 기록함

## 검증

```text
node scripts/harness/check-docs.mjs
pnpm test:harness
```

## 진행 로그

### 2026-06-25

- 상태: active 승격
- 다음: Phase 4 착수 전에 하네스 검사 구조를 먼저 정리한다.

### 2026-06-25 — 구현과 검증

- 상태: 완료
- 범위: `check-docs` 단일 CLI와 rule 배열은 유지하고, 누락 term reporting, acceptance checkbox 파싱, plan lifecycle error 생성을 순수 helper로 분리했다.
- 테스트: `missingTerms`, `acceptanceCheckboxes`, `planLifecycleErrors` 테스트를 추가했다.
- 보류: `rules/*.mjs`, class runner, config schema, plugin 구조는 현재 규모에서는 과투자로 판단해 도입하지 않았다.
- 검증: `node scripts/harness/check-docs.mjs` 통과, `pnpm test:harness` 통과.

## 결과

Phase 4 착수 전 하네스 검사 구조 정리를 완료했다.
