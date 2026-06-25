---
name: contextual-commits
description: Use when the user asks to split local changes into focused commits, group work by context, stage selected files or hunks, or make several conventional commits from one mixed diff.
---

# Contextual Commits

## Goal

Turn a mixed working tree into small commits that each explain one coherent context: product code, architecture docs, harness rules, tests, or tooling.

## Workflow

1. Inspect the working tree with `git status --short --untracked-files=all`, `git diff --stat`, and targeted `git diff`.
2. Group changes by the reason they should be reviewed together, not by file extension alone.
3. Keep unrelated user changes out of each group. If ownership is unclear, inspect the diff before staging.
4. For each group, stage only the relevant files or hunks, then review `git diff --cached --stat` and `git diff --cached`.
5. Run the smallest useful verification before committing, and run the broader project gate after the final group when practical.
6. Present one pre-commit safety check for the commit plan: groups, staged files/stat for the first commit or planned file sets, proposed commit messages, verification run and result, unstaged or excluded changes, and remaining risk.
7. If the user invokes this skill or asks to do contextual commits, treat that request as approval to stage and commit the grouped changes after the safety check. Do not ask for a second approval.
8. If the user explicitly asks only for a commit plan, grouping advice, draft commit messages, or review without committing, stop before staging or committing and wait for a later commit instruction before the first `git commit`.
9. Do not ask again between commits inside the approved plan unless the staged scope, commit message, verification result, or remaining risk materially changes.
10. After each approved commit, re-check `git status --short --untracked-files=all` before staging the next group.

## Grouping Heuristics

- **Feature boundary**: code, tests, lockfile, and plan entries that implement one user-visible or architecture-visible feature belong together.
- **Policy or architecture**: rules such as package boundary guidance belong in a separate docs commit unless they are required to explain the feature commit.
- **Skill or automation**: project-local skill files belong in their own commit unless the skill is required by the preceding change.
- **Generated or lock files**: include them with the change that caused them.
- **Completed docs**: avoid rewriting completed records unless the current task explicitly needs it.

## Before Committing

- Confirm the staged diff has one theme and no accidental files.
- Confirm verification output exists for the staged group or for the complete stack.
- Present the pre-commit safety check for the commit plan. If the user invoked contextual commits, do not ask for another approval.
- Continue through the approved commit plan without repeated approval unless the plan materially changes.
- Do not push, create PRs, or merge unless the user explicitly asks.
