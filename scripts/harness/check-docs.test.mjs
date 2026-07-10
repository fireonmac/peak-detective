import { describe, expect, test } from "vitest";

import {
  acceptanceCheckboxes,
  branchChangesRequireCompletedPlanRecord,
  githubHeadingSlug,
  markdownSectionContent,
  missingTerms,
  planFilenameErrors,
  planLifecycleErrors,
  roadmapPlanState,
} from "./check-docs.mjs";

describe("githubHeadingSlug", () => {
  test.each([
    ["나의 첫 번째 Heading", "나의-첫-번째-heading"],
    ["🚀 배포(Deployment) 전략", "배포deployment-전략"],
    ["`AGENTS.md` 파일", "agentsmd-파일"],
    ["Q. 왜 (이런) 결정을 했는가?", "q-왜-이런-결정을-했는가"],
    ["[작업 Intake](docs/agent/playbook.md#작업-intake)", "작업-intake"],
    ["Phase 3 — 첫 데이터 세로 슬라이스", "phase-3-첫-데이터-세로-슬라이스"],
  ])("%s -> %s", (heading, expected) => {
    expect(githubHeadingSlug(heading)).toBe(expected);
  });
});

describe("markdownSectionContent", () => {
  test("returns content until the next same-or-higher-level heading", () => {
    const body = [
      "# 문서",
      "",
      "## 대상",
      "첫 줄",
      "### 세부",
      "세부 줄",
      "## 다음",
      "다음 줄",
    ].join("\n");

    expect(markdownSectionContent(body, "대상")).toBe("첫 줄\n### 세부\n세부 줄");
  });

  test("returns null when the heading is missing", () => {
    expect(markdownSectionContent("# 문서", "없음")).toBeNull();
  });
});

describe("roadmapPlanState", () => {
  test("reads linked active and pending plans", () => {
    const roadmap = [
      "| 항목 | 상태 |",
      "|---|---|",
      "| 활성 계획 | [작업](plans/active/work.md) |",
      "| 대기 계획 | [다음](plans/pending/next.md) |",
    ].join("\n");

    expect(roadmapPlanState(roadmap)).toEqual({
      activePlan: "plans/active/work.md",
      hasNoActivePlan: false,
      pendingPlan: "plans/pending/next.md",
      pendingPlanCount: 1,
    });
  });

  test("allows roadmap to explicitly have no active plan", () => {
    const roadmap = [
      "| 항목 | 상태 |",
      "|---|---|",
      "| 활성 계획 | 없음 |",
      "| 대기 계획 | [다음](plans/pending/next.md) |",
    ].join("\n");

    expect(roadmapPlanState(roadmap)).toEqual({
      activePlan: null,
      hasNoActivePlan: true,
      pendingPlan: "plans/pending/next.md",
      pendingPlanCount: 1,
    });
  });

  test("counts multiple pending links in the roadmap row", () => {
    const roadmap = [
      "| 항목 | 상태 |",
      "|---|---|",
      "| 활성 계획 | 없음 |",
      "| 대기 계획 | [다음](plans/pending/next.md), [후속](plans/pending/later.md) |",
    ].join("\n");

    expect(roadmapPlanState(roadmap)).toEqual({
      activePlan: null,
      hasNoActivePlan: true,
      pendingPlan: "plans/pending/next.md",
      pendingPlanCount: 2,
    });
  });
});

describe("missingTerms", () => {
  test("returns only terms absent from the body", () => {
    expect(missingTerms("alpha beta", ["alpha", "gamma"])).toEqual(["gamma"]);
  });
});

describe("acceptanceCheckboxes", () => {
  test("reads acceptance checkbox completion states", () => {
    const body = [
      "## Acceptance",
      "",
      "- [x] 완료",
      "- [ ] 대기",
      "- [X] 대문자 완료",
      "",
      "## 다음",
    ].join("\n");

    expect(acceptanceCheckboxes(body)).toEqual([true, false, true]);
  });

  test("returns an empty list when acceptance section is missing", () => {
    expect(acceptanceCheckboxes("# 문서")).toEqual([]);
  });
});

describe("planLifecycleErrors", () => {
  test("requires active and pending plan filenames to start with a date", () => {
    expect(planFilenameErrors("docs/plan/pending/phase-5-work.md", "pending")).toEqual([
      "docs/plan/pending/phase-5-work.md: pending plan filename must use YYYY-MM-DD-<task>.md",
    ]);

    expect(planFilenameErrors("docs/plan/active/2026-07-09-work.md", "active")).toEqual([]);
    expect(planFilenameErrors("docs/plan/completed/phase-5-work.md", "completed")).toEqual([]);
  });

  test("requires active plans with fully checked acceptance to move out of active", () => {
    const body = [
      "---",
      "status: active",
      "---",
      "",
      "## Acceptance",
      "",
      "- [x] 완료",
    ].join("\n");

    expect(planLifecycleErrors("docs/plan/active/work.md", "active", body)).toEqual([
      "docs/plan/active/work.md: active plan has all acceptance items checked; move it to completed/ or reopen scope",
    ]);
  });

  test("requires completed plans to include a completion date", () => {
    const body = ["---", "status: completed", "---"].join("\n");

    expect(planLifecycleErrors("docs/plan/completed/work.md", "completed", body)).toEqual([
      "docs/plan/completed/work.md: completed plan must declare completed: YYYY-MM-DD",
    ]);
  });

  test("allows at most one active progress log entry to stay open", () => {
    const body = [
      "---",
      "status: active",
      "---",
      "",
      "## 진행 로그",
      "",
      "### 첫 작업",
      "",
      "- 상태: 진행 중",
      "",
      "### 둘째 작업",
      "",
      "- 상태: 진행 중",
    ].join("\n");

    expect(planLifecycleErrors("docs/plan/active/work.md", "active", body)).toEqual([
      "docs/plan/active/work.md: active plan must not keep more than one progress log entry as 진행 중",
    ]);
  });
});

describe("branchChangesRequireCompletedPlanRecord", () => {
  test("does not require a plan record for docs-only changes", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "docs/development/code.md",
      "docs/plan/pending/2026-07-09-next.md",
    ])).toBe(false);
  });

  test("requires a completed plan record for implementation changes", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "packages/jobs/src/cli/run-scheduler.ts",
      "docs/plan/pending/2026-07-09-next.md",
    ])).toBe(true);
  });

  test("accepts implementation changes with a completed plan record", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "docker-compose.yml",
      "docs/plan/completed/2026-07-09-sec-insider-scheduler.md",
    ])).toBe(false);
  });

  test("does not accept an active plan as PR completion record", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "apps/web/src/app/page.tsx",
      "docs/plan/active/2026-07-09-work.md",
    ], () => true)).toBe(true);
  });

  test("does not accept an active plan even when a completed plan is present", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "packages/jobs/src/cli/run-scheduler.ts",
      "docs/plan/active/2026-07-09-work.md",
      "docs/plan/completed/2026-07-09-work.md",
    ], () => true)).toBe(true);
  });

  test("accepts a completed plan when the active plan was moved out of the final tree", () => {
    expect(branchChangesRequireCompletedPlanRecord([
      "packages/jobs/src/cli/run-scheduler.ts",
      "docs/plan/active/2026-07-09-work.md",
      "docs/plan/completed/2026-07-09-work.md",
    ], (file) => !file.startsWith("docs/plan/active/"))).toBe(false);
  });
});
