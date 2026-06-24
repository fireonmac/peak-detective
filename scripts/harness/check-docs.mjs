import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const errors = [];

const REQUIRED_ROLE_ALIASES = [
  "@product",
  "@design",
  "@architecture",
  "@decisions",
  "@roadmap",
  "@harness",
  "@playbook",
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

const REQUIRED_PR_TEMPLATE_SNIPPETS = [
  "## 작업 Intake",
  "작업 크기: Small / Medium / Large",
  "변경 종류: 문서 / UI / Domain / Repository / Job / 기술 스택 / package·dependency / public contract / schema·migration / 하네스",
  "확인한 정본 문서:",
  "실행 계획: 생성함 / 기존 계획 갱신 / small-scope 예외",
  "## Merge 소유권",
  "`docs/conventions.md`의 Merge 규칙을 확인함",
  "최종 merge 실행은 사용자가 직접 하거나",
  "추천 merge 방식",
];

const REQUIRED_AGENTS_SNIPPETS = [
  "## Work Intake Protocol",
  "에이전트가 모든 요청에 대해 아래 절차를 자동 적용한다.",
  "1. Intake: 요청을 작업 종류와 크기로 분류한다.",
  "2. Route: `docs/README.md`와 project-context skill을 사용해 필요한 정본 문서만 선택한다.",
  "3. Impact: 코드, 설정, 문서, 실행 계획, 결정 기록, CI, 보안·데이터 경계 중 무엇이 영향을 받는지 점검한다.",
  "4. Plan: Medium·Large 작업 또는 기술 스택·package/dependency·public contract·schema/migration·하네스 변경",
  "5. Execute: 허용 변경 범위 안에서만 수정한다.",
  "6. Verify: 변경 종류에 맞는 deterministic gate를 실행한다.",
  "7. Record: 실행 계획, 관련 역할 문서, 결정 기록, PR 본문에 실제 변경·검증·남은 위험·생략 이유를 기록한다.",
  "8. PR: PR 템플릿의 작업 분류, 확인한 정본 문서, 계획/예외, 검증, merge 소유권을 채운다.",
  "merge-ready 상태에서 멈춘다.",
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
    docsFile: "docs/architecture.md",
    requiredText: "초기 지표 관측 저장소 계약은 `IndicatorObservationRepository`다.",
    label: "initial indicator repository contract",
  },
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
  return walk(absolute(`docs/plans/${kind}`))
    .filter((path) => path.endsWith(".md"))
    .map((path) => relative(root, path));
}

function isActiveMarkdown(file) {
  return !file.startsWith("docs/archive/") && !file.startsWith("docs/plans/completed/");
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

  for (const snippet of snippets) {
    if (!body.includes(snippet)) {
      fail(`${file}: missing ${missingLabel}: ${snippet}`);
    }
  }
}

function acceptanceCheckboxes(body) {
  const section = body.match(/## Acceptance\n(?<content>[\s\S]*?)(?:\n## |\n$)/);
  if (!section?.groups?.content) return [];

  return [...section.groups.content.matchAll(/^- \[(?<mark>[ xX])\] /gm)].map(
    (match) => match.groups.mark.toLowerCase() === "x",
  );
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
    architecture: text("docs/architecture.md"),
    conventions: text("docs/conventions.md"),
    coreIndex: text("packages/core/src/index.ts"),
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
      for (const file of ctx.markdownFiles) {
        const body = text(file);
        const links = body.matchAll(/\[[^\]]*\]\(([^)]+)\)/g);

        for (const match of links) {
          const raw = match[1].trim().replace(/^<|>$/g, "");
          if (/^(https?:|mailto:|#)/.test(raw)) continue;

          const target = raw.split("#", 1)[0];
          if (!target) continue;

          const resolved = resolve(root, dirname(file), target);
          if (!existsSync(resolved)) {
            fail(`${file}: missing local link target ${raw}`);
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
    name: "Roadmap points to one active plan",
    run() {
      const roadmap = text("docs/roadmap.md");
      const activePlanMatch = roadmap.match(/\| 활성 계획 \| \[[^\]]+\]\(([^)]+)\) \|/);

      if (!activePlanMatch) {
        fail("docs/roadmap.md: missing active plan link in current state");
        return;
      }

      const planPath = resolve(root, "docs", activePlanMatch[1]);
      if (!existsSync(planPath)) {
        fail(`docs/roadmap.md: active plan does not exist: ${activePlanMatch[1]}`);
        return;
      }

      if (!/^status:\s*active$/m.test(readFileSync(planPath, "utf8"))) {
        fail(`${relative(root, planPath)}: active plan must declare status: active`);
      }
    },
  },
  {
    name: "Plan files match their lifecycle directories",
    run() {
      for (const file of readPlanFiles("active")) {
        const body = text(file);
        if (!/^status:\s*active$/m.test(body)) {
          fail(`${file}: active plan must declare status: active`);
        }

        const acceptance = acceptanceCheckboxes(body);
        if (acceptance.length > 0 && acceptance.every(Boolean)) {
          fail(`${file}: active plan has all acceptance items checked; move it to completed/ or reopen scope`);
        }
      }

      for (const file of readPlanFiles("completed")) {
        const body = text(file);
        if (!/^status:\s*completed$/m.test(body)) {
          fail(`${file}: completed plan must declare status: completed`);
        }
        if (!/^completed:\s*\d{4}-\d{2}-\d{2}$/m.test(body)) {
          fail(`${file}: completed plan must declare completed: YYYY-MM-DD`);
        }
      }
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
      requireSnippets(
        ".github/pull_request_template.md",
        REQUIRED_PR_TEMPLATE_SNIPPETS,
        "PR template contract snippet",
      );
      requireSnippets("AGENTS.md", REQUIRED_AGENTS_SNIPPETS, "AGENTS intake protocol snippet");
    },
  },
  {
    name: "Architecture mirrors package facts",
    run(ctx) {
      for (const { when, snippet, label } of architectureSyncRules(ctx)) {
        if (when && !ctx.architecture.includes(snippet)) {
          fail(`docs/architecture.md: missing technology/boundary sync for ${label}`);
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
        !ctx.conventions.includes("테스트 러너는 Vitest를 기본값으로 사용한다")
      ) {
        fail("docs/conventions.md: missing Vitest test runner convention");
      }
    },
  },
];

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
