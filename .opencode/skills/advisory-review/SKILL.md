---
name: advisory-review
description: Provide an advisory review of changes using the local Gemma LLM model to catch semantic omissions and risks before a final human review.
---

# Advisory Reviewer Skill

## When to use

Use this skill AFTER a successful `pnpm harness:verify` (Deterministic Verifier), but BEFORE finalizing the Draft PR or seeking Final Review from the user. It is highly recommended for Medium and Large tasks.

## Procedure

1. Run `pnpm harness:review`. The command first runs `pnpm harness:verify` and stops if a deterministic Gate fails.
2. The command reviews committed, staged, unstaged, and untracked non-ignored changes against `main` with the local `gemma4:26b-mlx` model. Pass another target branch as the first argument when needed.
   Generated lockfile bodies and binary assets are summarized rather than sent verbatim so the reviewer can focus on semantic changes.
3. Wait for the model to output its analysis.
4. If the model points out valid risks, architectural flaws, or semantic omissions, address them.
5. Record the insights and remaining risks into the Draft PR body's "Remaining Risks" section.
6. Do NOT automatically assume the model is correct and do not treat its conclusion as approval. Use findings only to prompt Final Review or further investigation.
