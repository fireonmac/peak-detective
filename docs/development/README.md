# Development — 개발 문서 지도

이 폴더는 고점탐정의 구현 구조, UI 구현 기준, 코드 작성 규칙, 테스트, 리뷰, Git 운영 기준을 보관합니다.

| 문서 | 역할 |
|---|---|
| [architecture.md](architecture.md) | 시스템 경계, 데이터 흐름, 저장 모델, 런타임 구조 |
| [design.md](design.md) | 화면 구현자가 따르는 전역 UI/UX 기준, 상태 표현, 접근성, 반응형 기준 |
| [decisions.md](decisions.md) | 프레임워크, 런타임, 데이터, API, Job, provider 경계 결정 기록 |
| [code.md](code.md) | 코드 배치, 네이밍, 리팩터링 판단 기준 |
| [testing.md](testing.md) | 테스트 러너와 테스트 계층 기준 |
| [review.md](review.md) | pre-commit-review 점검 기준 |
| [git.md](git.md) | branch, commit, PR, merge 규칙 |
- 구현 후 실제 버전·명령·스키마·환경변수는 문서가 아니라 코드와 설정 파일을 정본으로 삼습니다.
- 현재 구현 구조와 목표 구조가 달라지기 시작하면 `architecture.md` 안에서 **현재 구현**과 **승인된 목표**를 분리합니다.

## 후보 문서

운영 문서는 아직 없지만, 작업 관례는 별도 정본으로 관리합니다.

| 후보 문서 | 목적 |
|---|---|
| `operations.md` | 로컬 실행, 환경변수, 배포, 백업, 복구 |
