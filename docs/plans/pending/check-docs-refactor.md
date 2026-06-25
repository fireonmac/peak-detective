---
id: check-docs-refactor
status: pending
updated: 2026-06-25
---

# check-docs 리팩토링

## 목표

`scripts/harness/check-docs.mjs`의 단일 CLI와 rule 배열은 유지하면서, roadmap/plan lifecycle, Markdown heading/section, failure reporting 같은 순수 helper 경계를 더 선명하게 나눈다.

## 관련 컨텍스트

- [@harness](../../harness.md): 문서 구조 검사와 결정적 Gate
- [@playbook](../../playbook.md): 문서 변경 검증 기준
- [@conventions](../../conventions.md): 커밋과 에이전트 작업 규칙

## 허용 변경 범위

- `scripts/harness/check-docs.mjs`
- `scripts/harness/check-docs.test.mjs`
- 필요한 경우 하네스 관련 문서

제품 코드, 앱 UI, DB, Job, provider, Phase 4 디자인 구현은 변경하지 않는다.

## Acceptance

- [ ] roadmap/plan lifecycle 파싱 helper와 rule 책임이 분리됨
- [ ] Markdown heading/section helper가 테스트 가능한 순수 함수로 유지됨
- [ ] failure reporting 흐름이 현재보다 읽기 쉬워짐
- [ ] `rules/*.mjs`, class runner, config schema, plugin 구조 도입 여부를 보류 또는 채택 근거와 함께 기록함

## 검증

```text
node scripts/harness/check-docs.mjs
pnpm test:harness
```

## 진행 로그

### 2026-06-25

- 상태: 대기
- 다음: Phase 4 착수 전에 하네스 검사 구조를 먼저 정리한다.

## 결과

Phase 4 착수 전까지 pending에 둔다.
