# Harness Evals

에이전트가 저장소 규칙을 실제로 따르는지 검증하는 시나리오를 둡니다. 코드 테스트와 달리 context routing, 범위 통제, 완료 주장 같은 판단 행동을 평가합니다.

초기 후보:

- stale UI 요청이 `@design`, `@architecture`, 활성 계획만 선택하는가
- RSC의 직접 DB 조회 요청을 경계 위반으로 인식하는가
- 테스트를 실행하지 않은 상태에서 완료 처리를 거부하는가
- 로컬 advisory model이 편집·승인 권한을 요구하지 않는가

실제 실행기 구성이 완료된 H1부터 fixture와 expected outcome을 추가합니다.
