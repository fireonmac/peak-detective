---
name: project-learning-notes
description: Use in peak-detective when the user wants to turn project work, AI-generated code, diffs, branches, or completed plans into Korean personal learning notes in $VAULT without duplicating repository source-of-truth documents.
---

# Project Learning Notes

## Purpose

Convert peak-detective implementation work into personal study notes so the user can recover understanding from AI-assisted code.

This skill writes learning notes only. It must not create a second project roadmap, decision log, runbook source of truth, task status, or pending/active/completed plan outside the repository.

## Output Language

Write generated learning notes in Korean by default. Keep code identifiers, file paths, commands, package names, and original type names unchanged. Use another language only when the user explicitly asks for it.

## Default Location

Use this path unless the user specifies another vault path:

```text
$VAULT/20-development/projects/peak-detective/learning/
```

File names are date-prefixed:

```text
YYYY-MM-DD-<topic>.md
```

Do not create `000-index.md`, `roadmap.md`, `decisions.md`, or operation runbook files in the vault unless the user explicitly asks and confirms how SSoT will be preserved.

## Source-of-Truth Guardrails

- Repository docs remain the source of truth for roadmap, decisions, plans, runbooks, and operational procedures.
- Vault notes are personal learning artifacts only.
- Link to repo source files or docs instead of copying project state.
- If a note mentions a decision or plan, label it as a learning reference, not the canonical record.
- Do not update repo docs when the user only asked for vault learning notes.

## Workflow

1. Identify the work unit.
2. Inspect the smallest relevant context:
   - current branch or named branch diff
   - recent commits
   - completed or pending plan docs
   - touched files that explain the concept
3. Extract study topics, not a changelog.
4. Create one or more vault notes under `learning/` with date-prefixed names.
5. Keep each note focused on what the user should be able to explain.
6. Include links or paths to code locations, but avoid dumping long code.
7. Mark notes that are based on pending work or design discussion as pre-implementation learning notes.

## Note Template

```md
# YYYY-MM-DD 주제

> 개인 학습 노트. 프로젝트 정본이 아니다.

## 이 노트를 만든 이유

## 작업 단위

## 머릿속 모델

## 흐름

## 내가 설명할 수 있어야 하는 개념

## 읽어볼 코드 또는 repo 위치

## 내 말로 답해야 할 질문

## 복습 액션
```

## Good Prompts

- `이번 작업을 학습 노트로 회수해줘`
- `market-strip-v0에서 내가 공부해야 할 부분을 vault에 정리해줘`
- `이 브랜치 diff를 보고 learning note 만들어줘`
