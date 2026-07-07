# @testing — 테스트 기준

이 문서는 테스트 러너와 테스트 계층의 기본 기준을 소유합니다. 작업별 검증 선택과 완료 판정은 [@agent-playbook](../agent/playbook.md)이 소유하고, pre-commit-review 기준은 [@review](review.md)를 따릅니다.

## 테스트 규칙

- 단위, 통합, 패키지 테스트 러너는 Vitest를 기본값으로 사용한다.
- Node 내장 `node:test`는 새 테스트의 기본값으로 사용하지 않는다.
- PostgreSQL 관련 테스트는 Vitest를 사용하더라도 실제 PostgreSQL integration test 원칙을 유지한다.
- React 컴포넌트 테스트, fake timer, mocking, coverage가 필요해지면 Vitest 생태계 안에서 설정을 확장한다.
