import { describe, expect, test } from "vitest";

import { githubHeadingSlug } from "./check-docs.mjs";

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
