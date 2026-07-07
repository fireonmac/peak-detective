# @review — 리뷰 기준

이 문서는 pre-commit-review의 점검 기준을 소유합니다. 언제 리뷰를 기록하고 어떤 순서로 작업을 닫는지는 [@agent-playbook](../agent/playbook.md)이 소유하고, branch, commit, PR, merge 규칙은 [@git](git.md)를 따릅니다.

## pre-commit-review 기준

- pre-commit-review는 사용자가 아니라 에이전트가 수행하는 자체 검증이다.
- 관점은 목표 달성, 경계·유연성, 선언성·가독성, 테스트·검증, 운영 위험·문서 정합성이다.
- 결정적 검증인 lint, typecheck, test, build, 문서 검사를 대체하지 않는다.
- 형식적 요약만 남기지 말고, 발견한 결함이 현재 범위 안이면 수정하고 관련 검증을 다시 실행한다.
- 현재 범위 밖이거나 로컬에서 확인할 수 없는 위험은 남은 위험으로 기록한다.
