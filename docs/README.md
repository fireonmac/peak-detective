# 고점탐정 문서 지도

이 디렉터리는 문서를 **질문의 역할**로 나눕니다. LLM이나 작업자와 대화할 때 아래 별칭으로 문맥을 지정합니다.

## 역할별 문서

| 별칭 | 문서 | 답하는 질문 | 답하지 않는 질문 |
|---|---|---|---|
| `@product` | [product/README.md](product/README.md) | 제품 정의와 범위는 무엇인가? | 화면 구현법, 기술 스택 |
| `@surfaces` | [product/surfaces.md](product/surfaces.md) | 화면·페이지 후보는 무엇인가? | 전역 UI 구현 기준, 구현 코드 |
| `@product-decisions` | [product/decisions.md](product/decisions.md) | 제품 결정을 왜 했고 언제 재검토하는가? | 런타임·저장소·에이전트 결정 |
| `@architecture` | [development/architecture.md](development/architecture.md) | 시스템 경계와 데이터 흐름은 무엇인가? | 제품 우선순위, 작업 완료 상태 |
| `@design` | [development/design.md](development/design.md) | UI 구현 기준과 상태 표현은 무엇인가? | 제품 범위 결정, 화면·페이지 후보 |
| `@development-decisions` | [development/decisions.md](development/decisions.md) | 개발 구조 결정을 왜 했고 언제 재검토하는가? | 제품 surface 결정, 에이전트 결정 |
| `@code` | [development/code.md](development/code.md) | 코드 배치와 리팩터링 기준은 무엇인가? | 커밋/PR/merge 운영 규칙 |
| `@git` | [development/git.md](development/git.md) | branch, commit, PR, merge 규칙은 무엇인가? | 코드 배치 판단, 테스트 기준 |
| `@testing` | [development/testing.md](development/testing.md) | 테스트 계층 기준은 무엇인가? | 작업별 검증 선택, CI/CD |
| `@review` | [development/review.md](development/review.md) | pre-commit-review 기준은 무엇인가? | 작업 순서, Git/PR 운영 규칙 |
| `@roadmap` | [plan/roadmap.md](plan/roadmap.md) | 현재 어디에 있고 다음에 무엇을 만드는가? | 개별 작업의 세부 완료 조건 |
| `@plans` | [plan/README.md](plan/README.md) | 실행 계획의 생명주기는 어떻게 관리하는가? | 제품·기술 정본 |
| `@harness` | [agent/harness.md](agent/harness.md) | 에이전트 하네스 구조는 무엇인가? | 제품 기능과 런타임 구조 |
| `@agent-playbook` | [agent/playbook.md](agent/playbook.md) | 에이전트 작업 절차는 무엇인가? | 제품 비전, 장기 전략 |
| `@agent-decisions` | [agent/decisions.md](agent/decisions.md) | 에이전트 결정을 왜 했고 언제 재검토하는가? | 제품·개발 결정 |

예시:

```text
@product 기준으로 MVP 범위를 검토해줘.
@design의 데이터 신뢰도 표현을 기준으로 홈 카드를 설계해줘.
@architecture를 따르고 @agent-playbook Phase 1 범위만 구현해줘.
@harness 기준으로 이 작업의 실행기와 검증 Gate를 선택해줘.
이 변경이 @development-decisions의 Hono 도입 조건을 충족하는지 판단해줘.
```

`@이름`은 파일을 가리키는 대화용 별칭입니다. 저장소 도구가 별칭을 자동 해석하지 않으면 위 표의 파일 경로를 함께 전달합니다.

## 지원 문서

| 문서 | 역할 |
|---|---|
| [제품 문서 지도](product/README.md#제품-문서-지도) | 제품 정의, surface 후보, 제품 결정 기록의 product 폴더 진입점 |
| [개발 문서 지도](development/README.md) | 구현 구조, UI, 코드, 테스트, 리뷰, Git 기준의 development 폴더 진입점 |
| [에이전트 문서 지도](agent/README.md) | 하네스, 작업 절차, 에이전트 결정 기록의 agent 폴더 진입점 |
| [하네스 참고 자료](references/harness.md) | Codex, Hermes와 보류 도구의 공식 자료 |
| [실행 계획](plan/README.md) | 활성 작업, 대기 작업, 완료된 작업과 backlog의 수명주기 |

## 현재 작업

현재 단계와 다음 작업은 [@roadmap](plan/roadmap.md#현재-상태), 세부 체크 항목과 완료 기준은 [@agent-playbook](agent/playbook.md)을 따릅니다. 상태 값을 이 문서에 복사하지 않습니다.

## SSoT 규칙

1. 한 사실은 가장 가까운 역할 문서 한 곳에서만 정의합니다.
2. 다른 문서에서 필요하면 요약을 복사하지 않고 링크합니다.
3. UI 페이지·컴포넌트의 세부 정보 구조는 구현 경로의 가장 가까운 `README.md`에서 정의하고, `@design`은 전역 원칙만 정의합니다.
4. 작업 상태는 `@roadmap`, 세부 체크와 검증 결과는 `@agent-playbook`과 실행 계획에서만 바꿉니다.
5. 제품 선택을 바꾸면 `@product-decisions`, 개발 구조를 바꾸면 `@development-decisions`, 에이전트 하네스를 바꾸면 `@agent-decisions`에 근거를 남깁니다.
6. 역할 라우팅은 이 파일에서만 정의합니다. `.agents/skills/project-context/SKILL.md`는 이 표를 읽는 adapter이며 개별 경로를 복제하지 않습니다. 루트 README에도 개별 문서 목록을 추가하지 않습니다.
