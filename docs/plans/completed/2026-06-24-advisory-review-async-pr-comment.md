---
id: advisory-review-async-pr-comment
phase: 1
status: completed
completed: 2026-06-24
---

# Advisory review 비동기 PR 코멘트 전환

## 작업 계약

- 작업 ID: `advisory-review-async-pr-comment`
- 현재 Phase: Phase 1 하네스 후속 정리
- 목표: 로컬 Qwen advisory review는 유지하되, 결과 전달을 PR 코멘트 기반 비동기 흐름으로 분리한다.
- 관련 컨텍스트: `@harness`, `@playbook`, `docs/harness-decisions.md`의 H-004/H-005
- 허용 변경 범위: `scripts/advisory-review.sh`, GitHub Actions workflow, 하네스 문서
- 변경 금지 범위: 제품 구현, Phase 2 DB 작업, 로컬 모델 제거
- 완료 조건: self-hosted runner에서 advisory review를 실행하고 PR 코멘트로 결과를 게시하는 workflow 정의, 로컬 동기식 리뷰 유지, 사용자 실행 절차 문서화
- 실행할 검증: shell syntax 확인, workflow/문서 정합성 확인, `git diff --check`
- 결정 변경: `harness-decisions`

## 변경 이유

기존 `harness:review`는 로컬에서 모델 결과를 끝까지 기다리는 동기식 흐름이라, 리뷰가 길어질수록 작업 진행을 막았다. 리뷰 엔진은 로컬 모델로 유지하되, 결과 전달만 PR 코멘트로 옮기면 대기 시간을 줄이면서도 advisory review를 계속 활용할 수 있다.

## 수정 내용

- `scripts/advisory-review.sh`에 PR 코멘트 추출용 마커를 추가하되, 로컬 실행에는 영향을 주지 않도록 환경변수로 활성화했다.
- `.github/workflows/advisory-review.yml`을 추가해 `self-hosted` + `peak-detective-review` 라벨 러너에서 advisory review를 실행하고 PR conversation comment를 게시하도록 구성했다.
- `docs/harness.md`와 `docs/harness-decisions.md`에 비동기 PR 코멘트 흐름과 러너 요구사항을 기록했다.

## 검증

- `bash -n scripts/advisory-review.sh`: 통과
- `git diff --check`: 통과
- workflow 파일은 정적 검토로 문법과 권한 구성을 확인했다

## 결과

로컬 모델을 유지하면서도 리뷰 결과는 PR에 비동기로 남길 수 있게 됐다. 이제 사용자는 로컬 `pnpm harness:review`를 기다릴 필요 없이, self-hosted runner가 남긴 PR 코멘트를 확인하면 된다.

## 사용자가 해야 할 일

- GitHub에 `self-hosted` 러너를 등록하고 `peak-detective-review` 라벨을 붙인다.
- 그 러너에서 Ollama가 실행되고 `qwen3.6:27b`가 `ollama list`에 보여야 한다.
- self-hosted runner가 저장소에 코멘트를 남길 수 있도록 Actions 권한을 유지한다.
- 이후 PR을 열거나 갱신하면 advisory review가 백그라운드에서 코멘트로 올라오는지 확인한다.
