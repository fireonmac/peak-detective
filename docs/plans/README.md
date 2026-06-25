# 실행 계획

복잡한 작업의 목표, 진행, 결정, 검증을 작업별 파일로 관리합니다. 계획 작성과 완료 기준은 [@playbook](../playbook.md)을 따릅니다.

## 디렉터리

```text
plans/
├── active/       진행 중인 Medium·Large 작업
├── pending/      계획은 있으나 선행 조건 때문에 아직 시작하지 않는 작업
├── completed/    완료되어 검증 증거가 남은 작업
└── backlog.md    아직 시작하지 않은 Phase별 후보
```

## 수명주기

1. `@roadmap`에서 시작할 작업을 선택합니다.
2. backlog의 관련 후보를 `active/<task>.md`로 구체화합니다. 시작 전 후보로 계획만 잡아둘 작업은 `pending/<task>.md`에 둡니다.
3. 목표, 범위, acceptance, 검증, 진행 상황을 같은 파일에 기록합니다.
4. pending 계획은 시작 전 후보이며 자동 실행하지 않습니다. active가 없고 pending만 있을 때의 확인 절차는 [@playbook의 격리와 통합](../playbook.md#격리와-통합)을 따릅니다.
5. 사용자가 진행 방식까지 선택한 뒤에만 해당 pending 계획을 `active/`로 이동하고 `status: active`로 바꿉니다.
6. 에이전트가 소유한 완료 정의와 검증을 통과하고 PR이 merge-ready가 되면 결과를 정리하고 `completed/`로 이동합니다. 최종 merge가 사용자 소유인 작업은 merge를 기다린다는 이유로 active에 남기지 않으며, 다음 Phase 계획은 통합 전까지 pending에 둡니다.
7. roadmap에는 현재 active 상태, pending 후보, 다음 작업만 반영합니다.

Small 작업은 별도 계획 없이 수행할 수 있지만, 검증 결과는 Git 또는 작업 보고에 남깁니다.

## 파일 규칙

- 파일명: `YYYY-MM-DD-<task>.md` 또는 장기 Phase 계획의 명확한 slug
- 활성 계획은 담당 상태와 다음 행동이 분명해야 하며, Acceptance가 모두 체크된 상태로 남기지 않습니다.
- pending 계획은 시작 전 후보로 유지하며, 현재 작업처럼 실행하지 않습니다.
- 브랜치 선택과 pending 승격 질문은 [@playbook의 격리와 통합](../playbook.md#격리와-통합)을 따릅니다.
- 완료 계획은 당시 명령과 결과를 보존하며 현재 지침으로 사용하지 않습니다.
- 새로운 제품·기술 결정을 계획 안에서만 확정하지 않습니다.
