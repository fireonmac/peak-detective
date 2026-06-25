import { describe, expect, test } from "vitest";

import { githubHeadingSlug, markdownSectionContent, roadmapPlanState } from "./check-docs.mjs";

describe("githubHeadingSlug", () => {
  test.each([
    ["나의 첫 번째 Heading", "나의-첫-번째-heading"],
    ["🚀 배포(Deployment) 전략", "배포deployment-전략"],
    ["`AGENTS.md` 파일", "agentsmd-파일"],
    ["Q. 왜 (이런) 결정을 했는가?", "q-왜-이런-결정을-했는가"],
    ["[작업 Intake](docs/playbook.md#작업-intake)", "작업-intake"],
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
    });
  });
});
