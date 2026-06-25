# @conventions — 실제 작업 규칙

이 문서는 코드 배치, 네이밍, 검증 규칙, PR 메타데이터 같은 실제 작업 관례의 정본입니다.

## 커밋 규칙

- 커밋 메시지는 Conventional Commits 형식을 사용한다.
- 형식: `type: 한국어 요약`
- 예시:
  - `fix: 리뷰 코멘트 반영`
  - `docs: PR 템플릿 언어 정리`
  - `chore: 검증 스크립트 정리`
- 제목은 짧고 결과 중심으로 쓴다.
- 본문이 필요하면 변경 이유와 검증 결과만 적는다.
- 에이전트는 커밋 실행 전에 staged diff, 커밋 메시지, 실행한 검증, 커밋에서 제외한 변경, 남은 위험을 요약한 pre-commit safety check를 제시한다.
- 사용자가 contextual-commits를 실행하라고 지시했다면 pre-commit safety check는 추가 허가 요청이 아니라 실행 전 보고다.
- 단일 커밋은 사용자가 contextual-commits 또는 커밋 실행을 명시했거나 safety check를 승인한 뒤에 실행한다. 여러 커밋으로 나누는 작업은 승인한 계획 안에서는 커밋마다 다시 묻지 않는다.
- 승인 이후 staged 범위, 커밋 메시지, 검증 결과, 남은 위험이 의미 있게 바뀌면 다시 승인받는다.

## PR 규칙

- 작업 브랜치는 도구나 작업자 접두어 없이 현재 작업 맥락을 잘 나타내는 결과 중심의 짧은 kebab-case 이름을 사용한다.
- 예시: `contrarian-product-positioning`, `phase-3-market-data-slice`, `docs-branch-conventions`
- PR은 Medium·Large 작업의 기본 통합 단위다. worktree 사용 여부와 무관하게 PR 본문에 범위, 검증, 남은 위험을 남긴다.
- worktree는 PR 필수 조건이 아니다. 병렬 작업, 장기 작업, main checkout 보존이 필요할 때만 사용한다.
- PR 제목과 본문은 저장소의 `pull_request_template.md` 언어를 따른다.
- 이 저장소에서는 기본적으로 한국어를 사용한다.
- PR 제목에는 도구나 작업자 접두어를 붙이지 않는다.
- 본문은 목표, 범위, 주요 변경, 검증, 남은 위험을 빠짐없이 적는다.

## Merge 규칙

- 에이전트는 PR을 만들고, CI와 검증 결과를 확인하고, merge 방식과 남은 위험을 추천할 수 있다.
- 에이전트의 기본 정지선은 `merge-ready`다. PR이 준비되면 링크, head commit, 검증 결과와 추천 merge 방식을 보고하고 멈춘다.
- 최종 merge 버튼은 사용자 소유다. 사용자가 특정 PR 번호와 merge 실행을 명시하지 않으면 에이전트는 `gh pr merge`, connector merge, GitHub UI 조작을 실행하지 않는다.
- 명시 지시 예: `PR #12 squash merge 해줘`. 모호한 지시 예: `마무리해`, `진행해`, `정리해`.
- 기본 추천 방식은 squash merge다. 단, 히스토리 자체가 리뷰 가치가 있는 변경 묶음이면 merge commit을 추천할 수 있다.
- 원격 branch 삭제도 별도 명시 승인 없이는 실행하지 않는다.

## 테스트 규칙

- 단위, 통합, 패키지 테스트 러너는 Vitest를 기본값으로 사용한다.
- Node 내장 `node:test`는 새 테스트의 기본값으로 사용하지 않는다.
- PostgreSQL 관련 테스트는 Vitest를 사용하더라도 실제 PostgreSQL integration test 원칙을 유지한다.
- React 컴포넌트 테스트, fake timer, mocking, coverage가 필요해지면 Vitest 생태계 안에서 설정을 확장한다.

## 에이전트 규칙

- 커밋이나 PR을 만들기 전에 이 문서를 먼저 확인한다.
- 코드가 포함된 작업 단위가 완료되면 완료 보고나 pre-commit safety check 전에 pre-commit-review를 기록한다. 이 리뷰는 사용자가 아니라 에이전트가 수행하며, 관점은 목표 달성, 경계·유연성, 선언성·가독성, 테스트·검증, 운영 위험·문서 정합성이다.
- 커밋은 pre-commit safety check와 사용자 승인 뒤에 만든다. 사용자가 contextual-commits를 실행하라고 지시한 경우 그 지시를 커밋 실행 승인으로 보며, 승인된 커밋 묶음 계획 안에서는 추가 확인 없이 진행할 수 있다.
- PR을 올릴 때는 `Merge 규칙`을 PR 본문 체크리스트와 종료 보고에 반영한다.
- 언어 규칙이 비어 있으면 영어 관성을 따르지 말고 한국어를 기본값으로 둔다.
- 템플릿과 실제 결과가 다르면 템플릿을 우선한다.
