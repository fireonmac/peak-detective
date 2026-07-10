import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const errors = [];

const REQUIRED_ROLE_ALIASES = [
  "@product",
  "@design",
  "@surfaces",
  "@product-decisions",
  "@architecture",
  "@development-decisions",
  "@code",
  "@git",
  "@testing",
  "@review",
  "@roadmap",
  "@plans",
  "@harness",
  "@agent-playbook",
  "@agent-decisions",
];

const FORBIDDEN_ACTIVE_TEXT = [
  { pattern: /@implementation/g, label: "legacy @implementation alias" },
  { pattern: /docs\/implementation\.md/g, label: "legacy implementation path" },
  {
    pattern: /harness\/(README|playbook|decisions|references)\.md/g,
    label: "legacy harness documentation path",
  },
  { pattern: /context-map\.yaml/g, label: "removed context-map reference" },
  {
    pattern: /\.opencode\/skills\/project-context/g,
    label: "removed OpenCode-specific context skill path",
  },
  { pattern: /Antigravity/gi, label: "removed alternate runner reference" },
];

const FORBIDDEN_PATHS = [
  {
    path: "harness/templates",
    reason: "remove unused harness artifact placeholder or wire it into CI/automation first",
  },
  {
    path: "harness/evals",
    reason: "remove unused harness artifact placeholder or wire it into CI/automation first",
  },
];

const REQUIRED_PR_TEMPLATE_SECTIONS = [
  "## 목표",
  "## 범위",
  "## 작업 Intake",
  "## 검증",
  "## 결정과 문서",
  "## 남은 위험",
  "## Merge 소유권",
];

const REQUIRED_PR_TEMPLATE_FIELDS = [
  "작업 크기:",
  "변경 종류:",
  "확인한 정본 문서:",
  "실행 계획:",
  "생략한 정본과 이유:",
  "추천 merge 방식:",
];

const REQUIRED_AGENT_SECTIONS = [
  "## Start Here",
  "## Work Intake Protocol",
  "## Working Contract",
  "## Verification",
  "## Safety",
];

const REQUIRED_AGENT_INTAKE_STEPS = [
  "Intake",
  "Route",
  "Impact",
  "Plan",
  "Execute",
  "Verify",
  "Record",
  "PR",
];

const REQUIRED_PRE_COMMIT_SAFETY_CONCEPTS = [
  {
    file: "docs/development/git.md",
    heading: "커밋 규칙",
    terms: [
      "pre-commit safety check",
      "staged diff",
      "커밋 메시지",
      "실행한 검증",
      "제외한 변경",
      "남은 위험",
      "사용자",
      "승인",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "격리와 통합",
    terms: [
      "Git 규칙",
      "pre-commit safety check",
      "사용자 승인",
      "커밋 묶음 계획",
    ],
  },
  {
    file: ".agents/skills/contextual-commits/SKILL.md",
    heading: "Workflow",
    terms: [
      "pre-commit safety check",
      "commit plan",
      "approval",
      "first `git commit`",
    ],
  },
];

const REQUIRED_PRE_COMMIT_REVIEW_CONCEPTS = [
  {
    file: "docs/agent/playbook.md",
    heading: "작업 중 규칙",
    terms: [
      "코드가 포함된 작업 단위",
      "pre-commit-review",
      "에이전트",
    ],
  },
  {
    file: "docs/development/review.md",
    heading: "pre-commit-review 기준",
    terms: [
      "pre-commit-review",
      "에이전트",
      "목표 달성",
      "경계·유연성",
      "선언성·가독성",
      "테스트·검증",
      "운영 위험·문서 정합성",
    ],
  },
  {
    file: "docs/agent/decisions.md",
    heading: "H-017 — 코드 포함 작업 단위 pre-commit-review 기록",
    terms: [
      "코드가 포함된 작업 단위",
      "pre-commit-review",
      "에이전트",
      "목표 달성",
      "경계·유연성",
      "선언성·가독성",
      "테스트·검증",
      "운영 위험·문서 정합성",
    ],
  },
  {
    file: ".agents/skills/pre-commit-review/SKILL.md",
    heading: "Workflow",
    terms: [
      "task-unit granularity",
      "목표 달성",
      "경계·유연성",
      "선언성·가독성",
      "테스트·검증",
      "운영 위험·문서 정합성",
    ],
  },
];

const REQUIRED_COMMIT_MESSAGE_LANGUAGE_CONCEPTS = [
  {
    file: "docs/development/git.md",
    heading: "커밋 규칙",
    terms: [
      "Conventional Commits",
      "형식: `type: 한국어 요약`",
      "사용자가 명시적으로 다른 언어를 요청하지 않는 한 한국어",
      "최종 `git commit -m`",
    ],
  },
  {
    file: ".agents/skills/contextual-commits/SKILL.md",
    heading: "Workflow",
    terms: [
      "docs/development/git.md",
      "`type: 한국어 요약`",
    ],
  },
  {
    file: ".agents/skills/contextual-commits/SKILL.md",
    heading: "Before Committing",
    terms: [
      "docs/development/git.md",
      "subject in Korean",
      "explicitly requests another language",
    ],
  },
  {
    file: "docs/agent/decisions.md",
    heading: "H-021 — contextual commits는 Git 규칙의 한국어 제목을 따른다",
    terms: [
      "type: 한국어 요약",
      "contextual-commits",
      "한국어",
    ],
  },
];

const REQUIRED_PROJECT_LEARNING_NOTES_CONCEPTS = [
  {
    file: "docs/agent/playbook.md",
    heading: "반복 절차 라우팅",
    terms: [
      "새 PR 생성 시 개인 학습 노트 회수",
      "`project-learning-notes` skill",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "작업 Intake",
    terms: [
      "새 PR",
      "`project-learning-notes` skill",
      "PR 템플릿",
      "merge-ready",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "격리와 통합",
    terms: [
      "새 PR",
      "`project-learning-notes` skill",
      "작업 보고",
      "note 경로 또는 미실행 이유",
      "$VAULT",
      "정본을 대체하지 않는다",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "작업 종료 보고",
    terms: [
      "새 PR 학습 노트:",
    ],
  },
  {
    file: "docs/agent/decisions.md",
    heading: "H-022 — 새 PR 생성 시 project-learning-notes 실행",
    terms: [
      "새 PR",
      "project-learning-notes",
      "$VAULT",
      "작업 보고",
      "note 경로 또는 미실행 이유",
    ],
  },
  {
    file: ".agents/skills/project-learning-notes/SKILL.md",
    heading: "Purpose",
    terms: [
      "personal study notes",
      "must not create a second project roadmap",
    ],
  },
];

const REQUIRED_SMALL_DIRECT_PUSH_CONCEPTS = [
  {
    file: "docs/agent/playbook.md",
    heading: "작업 Intake",
    terms: [
      "PR / Push",
      "Small direct-to-main",
      "`pnpm lint`",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "작업 크기 판단",
    terms: [
      "Small",
      "별도 브랜치 없이 현재 checkout",
    ],
  },
  {
    file: "docs/agent/playbook.md",
    heading: "격리와 통합",
    terms: [
      "Small 문서·하네스 수정",
      "별도 브랜치 없이 현재 checkout",
      "`pnpm lint`",
      "deterministic gate",
      "push 승인 경계",
    ],
  },
  {
    file: "docs/development/git.md",
    heading: "Push 규칙",
    terms: [
      "Small 문서·하네스 수정",
      "별도 브랜치나 PR 없이",
      "`pnpm lint`",
      "deterministic gate",
      "명시 승인 경계",
    ],
  },
  {
    file: "docs/agent/decisions.md",
    heading: "H-023 — Small direct-to-main push와 lint gate",
    terms: [
      "Small",
      "direct push",
      "`pnpm lint`",
      "deterministic gate",
      "현재 checkout",
    ],
  },
];

const PACKAGE_TEST_SCRIPT_PATHS = [
  "apps/web/package.json",
  "packages/core/package.json",
  "packages/db/package.json",
];

const PUBLIC_CONTRACT_DOC_SYNC = [
  {
    sourceFile: "packages/core/src/index.ts",
    symbol: "IndicatorObservationRepository",
    docsFile: "docs/development/architecture.md",
    requiredText: "초기 지표 관측 저장소 계약은 `IndicatorObservationRepository`다.",
    label: "initial indicator repository contract",
  },
];

const PLAN_RECORD_REQUIRED_CHANGE_PATTERNS = [
  /^apps\//,
  /^packages\//,
  /^scripts\//,
  /^\.github\/workflows\//,
  /^docker-compose\.ya?ml$/,
  /^\.env\.example$/,
  /^package\.json$/,
  /^pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/,
  /^tsconfig[^/]*\.json$/,
];

function fail(message) {
  errors.push(message);
}

function absolute(path) {
  return resolve(root, path);
}

function exists(path) {
  return existsSync(absolute(path));
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function text(path) {
  return readFileSync(absolute(path), "utf8");
}

function json(path) {
  return JSON.parse(text(path));
}

function hasPackage(pkg, name) {
  return Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);
}

function readMarkdownFiles() {
  return ["README.md", "AGENTS.md", ...walk(absolute("docs"))
    .filter((path) => path.endsWith(".md"))
    .map((path) => relative(root, path))];
}

function readPlanFiles(kind) {
  const planDir = absolute(`docs/plan/${kind}`);
  if (!existsSync(planDir)) return [];

  return walk(planDir)
    .filter((path) => path.endsWith(".md"))
    .map((path) => relative(root, path));
}

function gitOutput(args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function gitChangedFilesAgainstBase(baseRef = "origin/main") {
  const files = new Set();

  try {
    const mergeBase = gitOutput(["merge-base", "HEAD", baseRef]);
    for (const file of gitOutput(["diff", "--name-only", `${mergeBase}...HEAD`]).split("\n")) {
      if (file) files.add(file);
    }
  } catch {
    return [];
  }

  try {
    const status = gitOutput(["status", "--porcelain", "--untracked-files=all"]);
    for (const line of status.split("\n")) {
      if (!line) continue;

      const path = line.slice(3);
      const renamedTarget = path.includes(" -> ") ? path.split(" -> ").at(-1) : path;
      if (renamedTarget) files.add(renamedTarget);
    }
  } catch {
    // Ignore worktree status failures; committed branch diff is enough for CI.
  }

  return [...files].sort();
}

export function branchChangesRequireCompletedPlanRecord(
  changedFiles,
  fileExists = (file) => existsSync(resolve(root, file)),
) {
  const hasImplementationOrOpsChange = changedFiles.some((file) =>
    PLAN_RECORD_REQUIRED_CHANGE_PATTERNS.some((pattern) => pattern.test(file)),
  );

  if (!hasImplementationOrOpsChange) return false;

  const hasCompletedPlanRecord = changedFiles.some((file) => file.startsWith("docs/plan/completed/"));
  const hasActivePlanRecord = changedFiles.some((file) => file.startsWith("docs/plan/active/") && fileExists(file));

  return !hasCompletedPlanRecord || hasActivePlanRecord;
}

function isActiveMarkdown(file) {
  return !file.startsWith("docs/plan/completed/");
}

function parseRoleMap(docsIndex) {
  const rows = [...docsIndex.matchAll(/^\| `(@[^`]+)` \| \[[^\]]+\]\(([^)]+)\)/gm)];
  const roles = new Map();

  for (const [, alias, target] of rows) {
    if (roles.has(alias)) fail(`docs/README.md: duplicate role alias ${alias}`);
    roles.set(alias, target);
  }

  return roles;
}

function requireSnippets(file, snippets, missingLabel) {
  const body = text(file);

  reportMissingTerms(file, missingTerms(body, snippets), missingLabel);
}

function requireOrderedTerms(file, terms, label) {
  const body = text(file);
  let cursor = 0;

  for (const term of terms) {
    const index = body.indexOf(term, cursor);
    if (index < 0) {
      fail(`${file}: missing ${label}: ${term}`);
      return;
    }
    cursor = index + term.length;
  }
}

export function markdownSectionContent(body, heading) {
  const lines = body.split("\n");
  const headingPattern = /^(?<marks>#{1,6})\s+(?<title>.+?)\s*$/;
  let startIndex = -1;
  let level = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(headingPattern);
    if (match?.groups?.title === heading) {
      startIndex = index + 1;
      level = match.groups.marks.length;
      break;
    }
  }

  if (startIndex < 0) return null;

  let endIndex = lines.length;
  for (let index = startIndex; index < lines.length; index += 1) {
    const match = lines[index].match(headingPattern);
    if (match && match.groups.marks.length <= level) {
      endIndex = index;
      break;
    }
  }

  return lines.slice(startIndex, endIndex).join("\n");
}

function requireTermsInSection(file, heading, terms, label) {
  const section = markdownSectionContent(text(file), heading);
  if (section === null) {
    fail(`${file}: missing ${label} section: ${heading}`);
    return;
  }

  reportMissingTerms(file, missingTerms(section, terms), `${label} term in ${heading}`);
}

export function missingTerms(body, terms) {
  return terms.filter((term) => !body.includes(term));
}

function reportMissingTerms(file, terms, label) {
  for (const term of terms) {
    fail(`${file}: missing ${label}: ${term}`);
  }
}

export function acceptanceCheckboxes(body) {
  const section = body.match(/## Acceptance\n(?<content>[\s\S]*?)(?:\n## |$)/);
  if (!section?.groups?.content) return [];

  return [...section.groups.content.matchAll(/^- \[(?<mark>[ xX])\] /gm)].map(
    (match) => match.groups.mark.toLowerCase() === "x",
  );
}

export function githubHeadingSlug(heading) {
  return heading
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function markdownAnchors(file) {
  const counts = new Map();
  const anchors = new Set();
  const headings = text(file).matchAll(/^#{1,6}\s+(.+)$/gm);

  for (const [, heading] of headings) {
    const base = githubHeadingSlug(heading);
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }

  return anchors;
}

export function roadmapPlanState(roadmap) {
  const activePlanMatch = roadmap.match(/\| 활성 계획 \| \[[^\]]+\]\(([^)]+)\) \|/);
  const pendingRowMatch = roadmap.match(/^\| 대기 계획 \| (?<content>.+?) \|$/m);
  const pendingLinks = pendingRowMatch?.groups?.content
    ? [...pendingRowMatch.groups.content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1])
    : [];

  return {
    activePlan: activePlanMatch?.[1] ?? null,
    hasNoActivePlan: /\| 활성 계획 \| 없음 \|/.test(roadmap),
    pendingPlan: pendingLinks[0] ?? null,
    pendingPlanCount: pendingLinks.length,
  };
}

export function planLifecycleErrors(file, kind, body) {
  const errors = [];
  const expectedStatus = `status: ${kind}`;

  if (!new RegExp(`^status:\\s*${kind}$`, "m").test(body)) {
    errors.push(`${file}: ${kind} plan must declare ${expectedStatus}`);
  }

  if (kind === "completed" && !/^completed:\s*\d{4}-\d{2}-\d{2}$/m.test(body)) {
    errors.push(`${file}: completed plan must declare completed: YYYY-MM-DD`);
  }

  const acceptance = acceptanceCheckboxes(body);
  if (kind === "active" && acceptance.length > 0 && acceptance.every(Boolean)) {
    errors.push(`${file}: active plan has all acceptance items checked; move it to completed/ or reopen scope`);
  }

  const openProgressLogs = [...body.matchAll(/^- 상태: 진행 중$/gm)];
  if (kind === "active" && openProgressLogs.length > 1) {
    errors.push(`${file}: active plan must not keep more than one progress log entry as 진행 중`);
  }

  return errors;
}

export function planFilenameErrors(file, kind) {
  const errors = [];

  if (kind === "active" || kind === "pending") {
    const pattern = new RegExp(`^docs/plan/${kind}/\\d{4}-\\d{2}-\\d{2}-[a-z0-9][a-z0-9-]*\\.md$`);

    if (!pattern.test(file)) {
      errors.push(`${file}: ${kind} plan filename must use YYYY-MM-DD-<task>.md`);
    }
  }

  return errors;
}

function reportIssues(issues) {
  for (const issue of issues) fail(issue);
}

function decodeFragment(fragment) {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}

function buildContext() {
  const markdownFiles = readMarkdownFiles();
  const rootPackage = json("package.json");
  const webPackage = json("apps/web/package.json");
  const corePackage = json("packages/core/package.json");
  const dbPackage = json("packages/db/package.json");
  const docsIndex = text("docs/README.md");

  return {
    markdownFiles,
    activeMarkdownFiles: markdownFiles.filter(isActiveMarkdown),
    docsIndex,
    roles: parseRoleMap(docsIndex),
    packages: {
      root: rootPackage,
      web: webPackage,
      core: corePackage,
      db: dbPackage,
    },
    architecture: text("docs/development/architecture.md"),
    gitConventions: text("docs/development/git.md"),
    testingConventions: text("docs/development/testing.md"),
    coreIndex: text("packages/core/src/index.ts"),
    changedFilesAgainstMain: gitChangedFilesAgainstBase(),
  };
}

function architectureSyncRules(ctx) {
  return [
    {
      when: ctx.packages.root.packageManager?.startsWith("pnpm@"),
      snippet: "| 패키지 관리 | PNPM Workspaces |",
      label: "PNPM workspace package manager",
    },
    {
      when: hasPackage(ctx.packages.web, "next"),
      snippet: "| 웹 | Next.js App Router, React, TypeScript |",
      label: "Next.js web stack",
    },
    {
      when: hasPackage(ctx.packages.db, "pg"),
      snippet: "| 데이터베이스 | PostgreSQL |",
      label: "PostgreSQL dependency",
    },
    {
      when: hasPackage(ctx.packages.db, "drizzle-orm"),
      snippet: "| ORM | Drizzle ORM |",
      label: "Drizzle dependency",
    },
    {
      when:
        hasPackage(ctx.packages.root, "vitest") ||
        [ctx.packages.web, ctx.packages.core, ctx.packages.db].some((pkg) =>
          pkg.scripts?.test?.includes("vitest"),
        ),
      snippet: "| 테스트 러너 | Vitest |",
      label: "Vitest test runner",
    },
  ];
}

const rules = [
  {
    name: "Markdown local links resolve",
    run(ctx) {
      const anchorCache = new Map();

      for (const file of ctx.markdownFiles) {
        const body = text(file);
        const links = body.matchAll(/\[[^\]]*\]\(([^)]+)\)/g);

        for (const match of links) {
          const raw = match[1].trim().replace(/^<|>$/g, "");
          if (/^(https?:|mailto:)/.test(raw)) continue;

          const [target, fragment] = raw.split("#", 2);
          const targetFile = target || file;

          const resolved = resolve(root, dirname(file), targetFile);
          if (!existsSync(resolved)) {
            fail(`${file}: missing local link target ${raw}`);
            continue;
          }

          if (fragment && resolved.endsWith(".md")) {
            const markdownFile = relative(root, resolved);
            if (!anchorCache.has(markdownFile)) {
              anchorCache.set(markdownFile, markdownAnchors(markdownFile));
            }

            const anchor = githubHeadingSlug(decodeFragment(fragment));
            if (!anchorCache.get(markdownFile).has(anchor)) {
              fail(`${file}: missing local link heading ${raw}`);
            }
          }
        }
      }
    },
  },
  {
    name: "Docs role map has required aliases",
    run(ctx) {
      for (const alias of REQUIRED_ROLE_ALIASES) {
        if (!ctx.roles.has(alias)) fail(`docs/README.md: missing required role ${alias}`);
      }
    },
  },
  {
    name: "Root README only points to docs index",
    run() {
      const rootLinks = [...text("README.md").matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
        .map((match) => match[1])
        .filter((target) => !target.startsWith("http"));

      if (rootLinks.length !== 1 || rootLinks[0] !== "docs/README.md") {
        fail("README.md: keep exactly one local documentation entry link to docs/README.md");
      }
    },
  },
  {
    name: "Removed active-doc text stays removed",
    run(ctx) {
      for (const file of ctx.activeMarkdownFiles) {
        const body = text(file);

        for (const { pattern, label } of FORBIDDEN_ACTIVE_TEXT) {
          pattern.lastIndex = 0;
          if (pattern.test(body)) fail(`${file}: contains ${label}`);
        }
      }
    },
  },
  {
    name: "Unused harness artifact placeholders stay removed",
    run() {
      for (const { path, reason } of FORBIDDEN_PATHS) {
        if (exists(path)) fail(`${path}: ${reason}`);
      }
    },
  },
  {
    name: "Roadmap points to current active and pending plans",
    run() {
      const roadmap = text("docs/plan/roadmap.md");
      const { activePlan, hasNoActivePlan, pendingPlan, pendingPlanCount } = roadmapPlanState(roadmap);

      if (!activePlan && !hasNoActivePlan) {
        fail("docs/plan/roadmap.md: active plan must be a link or explicitly say 없음");
        return;
      }

      if (activePlan) {
        const planPath = resolve(root, "docs/plan", activePlan);
        if (!existsSync(planPath)) {
          fail(`docs/plan/roadmap.md: active plan does not exist: ${activePlan}`);
          return;
        }

        if (!/^status:\s*active$/m.test(readFileSync(planPath, "utf8"))) {
          fail(`${relative(root, planPath)}: active plan must declare status: active`);
        }
      }

      if (pendingPlanCount > 1) {
        fail("docs/plan/roadmap.md: pending plan row must point to exactly one next-up pending plan");
      }

      if (pendingPlan) {
        const pendingPlanPath = resolve(root, "docs/plan", pendingPlan);
        if (!existsSync(pendingPlanPath)) {
          fail(`docs/plan/roadmap.md: pending plan does not exist: ${pendingPlan}`);
          return;
        }

        if (!/^status:\s*pending$/m.test(readFileSync(pendingPlanPath, "utf8"))) {
          fail(`${relative(root, pendingPlanPath)}: pending plan must declare status: pending`);
        }
      }
    },
  },
  {
    name: "Plan files match their lifecycle directories",
    run() {
      for (const file of readPlanFiles("active")) {
        reportIssues(planFilenameErrors(file, "active"));
        reportIssues(planLifecycleErrors(file, "active", text(file)));
      }

      for (const file of readPlanFiles("pending")) {
        reportIssues(planFilenameErrors(file, "pending"));
        reportIssues(planLifecycleErrors(file, "pending", text(file)));
      }

      for (const file of readPlanFiles("completed")) {
        reportIssues(planFilenameErrors(file, "completed"));
        reportIssues(planLifecycleErrors(file, "completed", text(file)));
      }
    },
  },
  {
    name: "Implementation branches carry a completed plan record",
    run(ctx) {
      if (!branchChangesRequireCompletedPlanRecord(ctx.changedFilesAgainstMain)) return;

      fail(
        "docs/plan: branch changes implementation or operations files but does not have a completed plan record for PR completion, or still leaves an active plan in the final tree. Add/update docs/plan/completed and move active plans out of docs/plan/active; pending is only for future candidates.",
      );
    },
  },
  {
    name: "Project-context skill routes through docs index",
    run(ctx) {
      const contextSkillPath = ".agents/skills/project-context/SKILL.md";

      if (!exists(contextSkillPath)) {
        fail(`${contextSkillPath}: missing project context routing skill`);
        return;
      }

      const skill = text(contextSkillPath);
      if (!skill.includes("docs/README.md")) {
        fail(`${contextSkillPath}: must route through docs/README.md`);
      }

      for (const term of ["branch", "kebab-case", "without tool or agent prefixes"]) {
        if (!skill.includes(term)) {
          fail(`${contextSkillPath}: must remind agents to use project branch naming over platform defaults`);
        }
      }

      for (const target of ctx.roles.values()) {
        const normalized = target.replace(/^\.\//, "");
        if (skill.includes(`docs/${normalized}`)) {
          fail(`${contextSkillPath}: duplicates the docs/README.md route for docs/${normalized}`);
        }
      }
    },
  },
  {
    name: "Agent intake and PR template keep required contract",
    run() {
      requireSnippets(".github/pull_request_template.md", REQUIRED_PR_TEMPLATE_SECTIONS, "PR template section");
      requireSnippets(".github/pull_request_template.md", REQUIRED_PR_TEMPLATE_FIELDS, "PR template field");
      requireSnippets("AGENTS.md", REQUIRED_AGENT_SECTIONS, "AGENTS section");
      requireOrderedTerms("AGENTS.md", REQUIRED_AGENT_INTAKE_STEPS, "ordered intake step");
    },
  },
  {
    name: "Pre-commit safety approval remains documented",
    run() {
      for (const { file, heading, terms } of REQUIRED_PRE_COMMIT_SAFETY_CONCEPTS) {
        requireTermsInSection(file, heading, terms, "pre-commit safety concept");
      }
    },
  },
  {
    name: "Pre-commit review remains documented",
    run() {
      for (const { file, heading, terms } of REQUIRED_PRE_COMMIT_REVIEW_CONCEPTS) {
        requireTermsInSection(file, heading, terms, "pre-commit review concept");
      }
    },
  },
  {
    name: "Commit message language remains documented",
    run() {
      for (const { file, heading, terms } of REQUIRED_COMMIT_MESSAGE_LANGUAGE_CONCEPTS) {
        requireTermsInSection(file, heading, terms, "commit message language concept");
      }
    },
  },
  {
    name: "Project learning notes run with new PRs",
    run() {
      for (const { file, heading, terms } of REQUIRED_PROJECT_LEARNING_NOTES_CONCEPTS) {
        requireTermsInSection(file, heading, terms, "project learning notes concept");
      }
    },
  },
  {
    name: "Small direct-to-main push keeps lint gate",
    run() {
      for (const { file, heading, terms } of REQUIRED_SMALL_DIRECT_PUSH_CONCEPTS) {
        requireTermsInSection(file, heading, terms, "small direct push concept");
      }
    },
  },
  {
    name: "Architecture mirrors package facts",
    run(ctx) {
      for (const { when, snippet, label } of architectureSyncRules(ctx)) {
        if (when && !ctx.architecture.includes(snippet)) {
          fail(`docs/development/architecture.md: missing technology/boundary sync for ${label}`);
        }
      }
    },
  },
  {
    name: "Public contracts are documented in their role docs",
    run() {
      for (const { sourceFile, symbol, docsFile, requiredText, label } of PUBLIC_CONTRACT_DOC_SYNC) {
        if (text(sourceFile).includes(symbol) && !text(docsFile).includes(requiredText)) {
          fail(`${docsFile}: missing public contract sync for ${label}`);
        }
      }
    },
  },
  {
    name: "Test scripts and conventions agree on Vitest",
    run(ctx) {
      for (const path of PACKAGE_TEST_SCRIPT_PATHS) {
        const pkg = json(path);
        if (pkg.scripts?.test && !pkg.scripts.test.includes("vitest")) {
          fail(`${path}: package test script must use Vitest`);
        }
      }

      if (
        hasPackage(ctx.packages.root, "vitest") &&
        !ctx.testingConventions.includes("테스트 러너는 Vitest를 기본값으로 사용한다")
      ) {
        fail("docs/development/testing.md: missing Vitest test runner convention");
      }
    },
  },
];

export function run() {
  const context = buildContext();

  for (const rule of rules) {
    rule.run(context);
  }

  if (errors.length > 0) {
    console.error(`Documentation harness failed with ${errors.length} error(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }

  console.log(
    `Documentation harness passed: ${context.markdownFiles.length} Markdown files, ${context.roles.size} role aliases, ${rules.length} rule groups.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run();
}
