---
name: pre-commit-review
description: Use when a task unit with code, tests, tooling, or harness behavior is complete and the agent must review its own changes before the final report or pre-commit safety check. This is an agent-owned quality review, not a request for the user to review.
---

# Pre-commit Review

Use this skill to make the agent perform a short quality review before asking the user to accept a completed task unit or commit plan.

## Workflow

1. Inspect the task request, relevant plan or contract, current diff, and verification output.
2. Review at task-unit granularity, not after every individual edit.
3. Check these perspectives:
   - 목표 달성
   - 경계·유연성
   - 선언성·가독성
   - 테스트·검증
   - 운영 위험·문서 정합성
4. If a fix is clearly in scope, apply it and rerun the relevant verification before reporting.
5. If a concern is outside scope or cannot be verified locally, report it as remaining risk.
6. Keep the output short and evidence-based.

## Output Shape

```text
Pre-commit review:
- 목표 달성:
- 경계/유연성:
- 선언성/가독성:
- 테스트/검증:
- 운영 위험/문서 정합성:
```

## Guardrails

- Do not replace deterministic gates such as lint, typecheck, tests, build, or document checks.
- Do not ask the user to perform this review; the agent owns it.
- Do not stage or commit changes from this skill. Use `contextual-commits` for commit grouping and approval.
- For documentation-only changes, keep the review proportional and skip code-only concerns.
