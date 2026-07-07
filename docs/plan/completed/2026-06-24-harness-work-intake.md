---
id: harness-work-intake
phase: harness
status: completed
completed: 2026-06-24
---

# Harness — 작업 Intake 프로토콜 정리

## 목표

`AGENTS.md`를 예외 규칙 목록이 아니라 모든 작업에 적용되는 intake 프로토콜로 정리하고, PR 템플릿과 문서 하네스가 그 절차를 확인하게 만든다.

## 관련 컨텍스트

- [@harness](../../agent/harness.md): 하네스 실행 흐름과 검증 원칙
- [@playbook](../../agent/playbook.md): 작업 크기 판단, 격리, 검증, 완료 정의
- [하네스 결정 기록](../../agent/decisions.md): 하네스 정책 변경 기록
- [@git-conventions](../../development/git.md): PR 메타데이터와 merge 규칙

## 허용 변경 범위

- `AGENTS.md`
- `docs/agent/harness.md`
- `docs/agent/playbook.md`
- `docs/README.md`
- `docs/development/decisions.md`
- `docs/agent/decisions.md`
- `.github/pull_request_template.md`
- `scripts/harness/check-docs.mjs`
- `harness/**`
- 이 실행 계획

제품 기능, DB schema, 테스트 러너, 앱 UI, Phase 3 구현은 변경하지 않는다.

## Acceptance

- [x] `AGENTS.md`가 모든 작업의 Intake → Impact → Plan → Execute → Verify → PR 흐름을 명시함
- [x] 사용자가 스킬명이나 절차명을 기억할 필요가 없고 에이전트가 자동 적용한다는 원칙이 남음
- [x] package/dependency/public contract/schema/harness 변경은 계획 또는 명시적 small-scope 예외를 요구함
- [x] PR 템플릿이 작업 분류, 확인한 정본 문서, 계획/예외 사유를 기록하게 함
- [x] `check-docs`가 intake protocol과 PR template 섹션 누락을 실패로 처리함
- [x] 하네스 결정 기록에 이번 정책 변경의 이유와 재검토 조건이 남음
- [x] 미사용 `harness/` artifact placeholder를 제거하고 실제 작동 중인 Gate 중심으로 문서를 정리함

## 검증

```text
node scripts/harness/check-docs.mjs
pnpm harness:verify
git diff --check
```

## 진행 로그

### 2026-06-24

- 상태: 계획 생성
- 맥락: Vitest 전환 과정에서 문서 싱크와 작업 순서가 사후 보정 형태로 누적됨
- 완료: `AGENTS.md`의 예외 목록형 규칙을 모든 작업의 Work Intake Protocol로 교체
- 완료: PR 템플릿에 작업 intake 섹션 추가
- 완료: `@harness`, `@playbook`, 하네스 결정 기록에 intake protocol을 반영
- 완료: `check-docs`가 AGENTS intake protocol과 PR template intake 섹션을 검사하도록 보강
- 검증: `node scripts/harness/check-docs.mjs`, `pnpm harness:verify`, `git diff --check` 통과
- 완료: Codex Pro 전환 상태에 맞춰 활성 문서의 이전 runner 참조를 제거하고 재유입 방지 검사를 추가
- 완료: `@decisions` 범위를 제품·기술·방향성 결정으로 명확히 하고, 미사용 `harness/` artifact placeholder를 제거
- 완료: `check-docs`를 선언형 rule group catalog와 공통 runner 구조로 리팩터링해 새 규칙 추가 지점을 명확히 함
- 완료: 특정 repository 계약명 검사를 `PUBLIC_CONTRACT_DOC_SYNC` 카탈로그로 분리해 예외성 하드코딩을 줄임
- 완료: 완료된 intake 계획을 `completed/`로 이동하고 active/completed plan lifecycle 검사를 추가
- 완료: AGENTS와 PR 템플릿 검사를 긴 문장 snippet 고정에서 heading, field, 단계 순서 중심 구조 검사로 완화
- 완료: `AGENTS.md`의 Intake 상세 설명을 `@playbook` 링크와 단계명 한 줄로 줄여 절차 중복을 축소
- 완료: `AGENTS.md`의 Safety 상세 브랜치·worktree·PR 설명을 `@playbook`과 `@git-conventions` 링크로 줄임
- 완료: `@harness`의 작업 계약·실행 흐름·권한 상세 설명을 `@playbook`과 `@git-conventions`로 위임하고, 하네스 문서는 역할·계층·검증 구조 중심으로 줄임
- 완료: `check-docs`가 Markdown local link의 heading anchor까지 검사하도록 보강해 잘못된 문서 내부 링크 재발을 막음
- 다음: PR #7 merge 후 Phase 3 active plan을 이어서 실행

## 원인 분석과 재발 방지

- 원인: 실행 계획의 완료 시점을 사용자 소유인 최종 PR merge와 혼동했다. 에이전트가 소유한 acceptance, 검증, PR 본문 갱신, CI 확인은 끝났지만 `merge 전`이라는 이유로 active에 남겼다.
- 원인: 기존 `check-docs`는 roadmap의 활성 계획 링크와 해당 파일의 `status: active`만 확인했다. `docs/plan/active` 전체를 열거하지 않았고, active 계획의 Acceptance가 모두 체크된 상태도 잡지 못했다.
- 영향: 새 작업을 시작할 때 active 계획이 두 개로 보였고, Phase 3 계획과 완료된 하네스 계획의 경계가 흐려졌다.
- 재발 방지: `check-docs`가 active/completed 디렉터리와 frontmatter 상태를 검사하고, active 계획의 Acceptance가 모두 체크되면 실패하도록 했다.
- 재발 방지: `docs/plan/README.md`와 `@playbook`에 merge-ready와 plan completed의 경계를 명시했다. 최종 merge가 사용자 소유인 작업은 merge를 기다린다는 이유만으로 active에 남기지 않는다.

## 결과

구현과 검증은 완료했다. PR #7은 merge-ready 상태이며 최종 merge는 사용자 소유다.
