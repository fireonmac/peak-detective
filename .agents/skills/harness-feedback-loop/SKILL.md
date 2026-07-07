---
name: harness-feedback-loop
description: Use when the user reports repeated harness/process friction, asks why a Codex workflow miss happened, asks to prevent recurrence, or wants rules, playbooks, gates, or skills adjusted so they do not need to repeat the same guidance.
---

# Harness Feedback Loop

Use this skill to turn repeated process feedback into a small durable harness improvement without expanding the product scope.

## Workflow

1. Stop the current implementation flow unless the user explicitly says to continue coding.
2. State the observed miss in one sentence, separating:
   - what happened
   - why the current harness allowed it
   - what user fatigue or risk it creates
3. Identify the smallest durable fix. Prefer this order:
   - clarify an existing role document
   - update an existing project skill
   - add or extend a deterministic `check-docs` rule
   - add a new skill only when the pattern is likely to recur across turns
4. Patch only the minimum files needed for the fix.
5. Run the smallest relevant harness verification, usually:
   - `node scripts/harness/check-docs.mjs`
   - `pnpm test:harness` if the harness test surface changed
6. Re-run the affected task step or review that originally exposed the miss.
7. Report:
   - root cause
   - prevention added
   - verification result
   - any remaining unstaged product-code changes

## Guardrails

- Do not convert every preference into a new rule. Use a durable rule only when the user has repeated the same correction or the miss can recur silently.
- Do not add heavy approval loops. Prefer one approval at the boundary where state becomes durable, such as branch choice, PR, merge, or commit plan.
- Keep fixes local to the harness surface. Do not change product architecture to solve a workflow problem.
- If the user asks for less fatigue, reduce repeated questions and repeated reports before adding new checklists.
- If the fix affects commits, preserve the rule that an approved commit plan should not ask again between commits unless scope, message, verification, or risk materially changes.

## Review Misses

When the miss is about omitted review, do not redefine the review checklist in this skill. Use the `pre-commit-review` skill and the criteria from `docs/agent/playbook.md` and `docs/development/review.md`, and only keep this skill responsible for the feedback loop: root cause, durable prevention, verification, and re-running the omitted review.
