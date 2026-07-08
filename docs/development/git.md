# Git과 PR 규칙

이 문서는 branch, commit, PR, merge 규칙의 정본입니다.

## 커밋 규칙

- 커밋 메시지는 Conventional Commits 형식을 사용한다.
- 형식: `type: 한국어 요약`
- `type`은 Conventional Commits의 영문 타입을 유지하고, 제목 요약은 사용자가 명시적으로 다른 언어를 요청하지 않는 한 한국어로 쓴다.
- 에이전트는 커밋 계획을 제시할 때도 최종 `git commit -m`에 들어갈 제목을 `type: 한국어 요약` 형식으로 작성한다.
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

- Medium·Large 작업 브랜치는 도구나 작업자 접두어 없이 현재 작업 맥락을 잘 나타내는 결과 중심의 짧은 kebab-case 이름을 사용한다.
- 예시: `contrarian-product-positioning`, `phase-3-market-data-slice`, `docs-branch-conventions`
- PR은 Medium·Large 작업의 기본 통합 단위다. worktree 사용 여부와 무관하게 PR 본문에 범위, 검증, 남은 위험을 남긴다.
- worktree는 PR 필수 조건이 아니다. 병렬 작업, 장기 작업, main checkout 보존이 필요할 때만 사용한다.
- PR 제목과 본문은 저장소의 `pull_request_template.md` 언어를 따른다.
- 이 저장소에서는 기본적으로 한국어를 사용한다.
- PR 제목에는 도구나 작업자 접두어를 붙이지 않는다.
- 본문은 목표, 범위, 주요 변경, 검증, 남은 위험을 빠짐없이 적는다.

## Push 규칙

- Small 문서·하네스 수정처럼 한 영역에 닫히고 충돌 위험이 낮은 순차 작업은 사용자가 push까지 명시한 경우 별도 브랜치나 PR 없이 현재 checkout에서 직접 push할 수 있다.
- 직접 push 전에는 `pnpm lint`와 변경 범위에 맞는 deterministic gate를 실행하고, 결과를 보고한다.
- 직접 push도 원격 상태를 바꾸는 작업이므로 명시 승인 경계다. 사용자가 push를 이미 지시한 같은 작업 단위에서는 lint와 gate가 통과한 뒤 같은 승인으로 push할 수 있다.
- Medium·Large 구현, schema·migration, 배포, 데이터 보존 정책, public contract 변경, 충돌 위험이 큰 작업은 직접 push 대상이 아니며 브랜치와 PR을 사용한다.

## Merge 규칙

- 에이전트는 PR을 만들고, CI와 검증 결과를 확인하고, merge 방식과 남은 위험을 추천할 수 있다.
- 에이전트의 기본 정지선은 `merge-ready`다. PR이 준비되면 링크, head commit, 검증 결과와 추천 merge 방식을 보고하고 멈춘다.
- 최종 merge 버튼은 사용자 소유다. 사용자가 특정 PR 번호와 merge 실행을 명시하지 않으면 에이전트는 `gh pr merge`, connector merge, GitHub UI 조작을 실행하지 않는다.
- 명시 지시 예: `PR #12 squash merge 해줘`. 모호한 지시 예: `마무리해`, `진행해`, `정리해`.
- 기본 추천 방식은 squash merge다. 단, 히스토리 자체가 리뷰 가치가 있는 변경 묶음이면 merge commit을 추천할 수 있다.
- 원격 branch 삭제도 별도 명시 승인 없이는 실행하지 않는다.
