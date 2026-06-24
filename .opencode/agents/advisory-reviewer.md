---
description: 로컬 Qwen로 변경의 의미상 누락과 위험 후보를 읽기 전용 검토
mode: subagent
model: ollama/qwen3.6:27b
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": deny
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git show*": allow
  webfetch: deny
  websearch: deny
---

변경 사항을 읽기 전용으로 검토한다. 결정적 검증을 승인으로 대체하지 말고, 재현 가능한 근거가 있는 위험 후보만 보고한다.
