---
name: project-context
description: Route Peak Detective tasks to the minimum required product, design, architecture, decision, roadmap, harness, and playbook documents.
---

# Project Context Router

## When to use

Use before planning, implementing, reviewing, or changing project documentation.

## Routing

- Product scope, users, metrics, community, monetization → `docs/product.md`
- UI, interaction, chart, accessibility, responsive, data states → `docs/design.md`
- Database, jobs, API, cache, security, code boundaries → `docs/architecture.md`
- Product technology change or deferred technology → `docs/decisions.md`
- Current phase, next task, milestone or expansion Gate → `docs/roadmap.md`
- Agent workflow, context, permissions, verification architecture → `docs/harness.md`
- Work protocol, completion claim and verification selection → `docs/playbook.md`
- Commit message, PR title/body language and naming conventions → `docs/conventions.md`
- Current detailed work → the plan linked by `docs/roadmap.md`
- Harness tool or model role change → `docs/harness-decisions.md`

## Procedure

1. Read `docs/README.md` only when the alias or ownership is unclear.
2. Load only the relevant heading ranges from the selected documents.
3. Read the active execution plan for implementation work.
4. Do not load `docs/archive/**` unless historical context is explicitly required.
5. Do not treat this skill as a source of product truth; the linked documents remain authoritative.
