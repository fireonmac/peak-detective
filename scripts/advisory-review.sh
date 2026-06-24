#!/usr/bin/env bash

set -euo pipefail

TARGET_BRANCH=${1:-main}
ADVISORY_MODEL=${ADVISORY_MODEL:-qwen3.6:27b}
MAX_UNTRACKED_BYTES=${MAX_UNTRACKED_BYTES:-262144}

if ! git rev-parse --verify --quiet "${TARGET_BRANCH}^{commit}" >/dev/null; then
  echo "Target branch '${TARGET_BRANCH}' does not resolve to a commit." >&2
  exit 2
fi

if ! command -v ollama >/dev/null 2>&1; then
  echo "Ollama is required for advisory review but was not found." >&2
  exit 2
fi

if ! ollama show "$ADVISORY_MODEL" >/dev/null 2>&1; then
  echo "Advisory model '$ADVISORY_MODEL' is not available. Run: ollama pull $ADVISORY_MODEL" >&2
  exit 2
fi

echo "Running deterministic verification before advisory review..."
pnpm harness:verify

MERGE_BASE=$(git merge-base "$TARGET_BRANCH" HEAD)
DIFF_STAT=$(git diff --stat "$MERGE_BASE" -- . \
  ':(exclude)pnpm-lock.yaml' \
  ':(exclude)**/*.ico')
DIFF_OUTPUT=$(git diff "$MERGE_BASE" -- . \
  ':(exclude)pnpm-lock.yaml' \
  ':(exclude)**/*.ico')

while IFS= read -r -d '' FILE; do
  case "$FILE" in
    pnpm-lock.yaml|*.ico)
      continue
      ;;
  esac

  FILE_SIZE=$(wc -c < "$FILE")
  if [ "$FILE_SIZE" -gt "$MAX_UNTRACKED_BYTES" ]; then
    echo "Skipping untracked file over ${MAX_UNTRACKED_BYTES} bytes: $FILE" >&2
    continue
  fi

  set +e
  FILE_DIFF=$(git diff --no-index -- /dev/null "$FILE")
  DIFF_STATUS=$?
  set -e

  if [ "$DIFF_STATUS" -gt 1 ]; then
    echo "Failed to generate diff for untracked file: $FILE" >&2
    exit "$DIFF_STATUS"
  fi

  DIFF_OUTPUT="${DIFF_OUTPUT}"$'\n'"${FILE_DIFF}"
done < <(git ls-files --others --exclude-standard -z)

if [ -z "$DIFF_OUTPUT" ]; then
  echo "No changes found compared to ${TARGET_BRANCH}."
  exit 0
fi

echo "Sending committed, staged, unstaged, and untracked changes to ${ADVISORY_MODEL}..."
if [ "${ADVISORY_REVIEW_MARKERS:-0}" = "1" ]; then
  echo "__ADVISORY_REVIEW_START__"
fi
{
  printf '%s\n' \
    "You are the read-only Advisory Reviewer for Peak Detective." \
    "Review the following Git diff for semantic omissions, security or reliability risks, scope violations, and contradictions with the repository contracts." \
    "Report concrete findings in Korean, ordered by severity, and cite file paths." \
    "Do not approve or reject the change: deterministic gates and the Final Reviewer own completion decisions." \
    "The deterministic verification passed immediately before this review. A file absent from the diff may already exist in the target branch; do not infer that unchanged files are missing from the repository." \
    "Generated lockfile bodies and binary assets are omitted from the patch; use the change summary and package manifests to assess dependency changes." \
    "Phase 1 acceptance requires pinned Node and PNPM, a minimal PNPM workspace and Next.js App Router, strict TypeScript and lint, root lint/typecheck/test/build commands, ignored secrets and generated files, a successful fresh-checkout install/build, documentation checks inside the project verification command, and a PR template with scope/verification/remaining-risk evidence." \
    "Change summary:" \
    "$DIFF_STAT" \
    "Git diff follows:"
  printf '%s\n' "$DIFF_OUTPUT"
} | ollama run "$ADVISORY_MODEL" --hidethinking --nowordwrap
if [ "${ADVISORY_REVIEW_MARKERS:-0}" = "1" ]; then
  echo "__ADVISORY_REVIEW_END__"
fi
