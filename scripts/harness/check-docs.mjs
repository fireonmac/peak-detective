import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const errors = [];

function fail(message) {
  errors.push(message);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function text(path) {
  return readFileSync(resolve(root, path), "utf8");
}

function json(path) {
  return JSON.parse(text(path));
}

function hasPackage(pkg, name) {
  return Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);
}

const markdownFiles = ["README.md", "AGENTS.md", ...walk(resolve(root, "docs"))
  .filter((path) => path.endsWith(".md"))
  .map((path) => relative(root, path))];

for (const file of markdownFiles) {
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

const docsIndex = text("docs/README.md");
const roleRows = [...docsIndex.matchAll(/^\| `(@[^`]+)` \| \[[^\]]+\]\(([^)]+)\)/gm)];
const roles = new Map();

for (const [, alias, target] of roleRows) {
  if (roles.has(alias)) fail(`docs/README.md: duplicate role alias ${alias}`);
  roles.set(alias, target);
}

const requiredRoles = [
  "@product",
  "@design",
  "@architecture",
  "@decisions",
  "@roadmap",
  "@harness",
  "@playbook",
];

for (const alias of requiredRoles) {
  if (!roles.has(alias)) fail(`docs/README.md: missing required role ${alias}`);
}

const rootLinks = [...text("README.md").matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
  .map((match) => match[1])
  .filter((target) => !target.startsWith("http"));

if (rootLinks.length !== 1 || rootLinks[0] !== "docs/README.md") {
  fail("README.md: keep exactly one local documentation entry link to docs/README.md");
}

const activeFiles = markdownFiles.filter(
  (file) =>
    !file.startsWith("docs/archive/") &&
    !file.startsWith("docs/plans/completed/"),
);
const stalePatterns = [
  [/@implementation/g, "legacy @implementation alias"],
  [/docs\/implementation\.md/g, "legacy implementation path"],
  [/harness\/(README|playbook|decisions|references)\.md/g, "legacy harness documentation path"],
  [/context-map\.yaml/g, "removed context-map reference"],
  [/\.opencode\/skills\/project-context/g, "removed OpenCode-specific context skill path"],
];

for (const file of activeFiles) {
  const body = text(file);
  for (const [pattern, label] of stalePatterns) {
    pattern.lastIndex = 0;
    if (pattern.test(body)) fail(`${file}: contains ${label}`);
  }
}

const roadmap = text("docs/roadmap.md");
const activePlanMatch = roadmap.match(/\| 활성 계획 \| \[[^\]]+\]\(([^)]+)\) \|/);

if (!activePlanMatch) {
  fail("docs/roadmap.md: missing active plan link in current state");
} else {
  const planPath = resolve(root, "docs", activePlanMatch[1]);
  if (!existsSync(planPath)) {
    fail(`docs/roadmap.md: active plan does not exist: ${activePlanMatch[1]}`);
  } else if (!/^status:\s*active$/m.test(readFileSync(planPath, "utf8"))) {
    fail(`${relative(root, planPath)}: active plan must declare status: active`);
  }
}

const contextSkillPath = ".agents/skills/project-context/SKILL.md";
if (!existsSync(resolve(root, contextSkillPath))) {
  fail(`${contextSkillPath}: missing project context routing skill`);
} else {
  const skill = text(contextSkillPath);
  if (!skill.includes("docs/README.md")) {
    fail(`${contextSkillPath}: must route through docs/README.md`);
  }

  for (const target of roles.values()) {
    const normalized = target.replace(/^\.\//, "");
    if (skill.includes(`docs/${normalized}`)) {
      fail(`${contextSkillPath}: duplicates the docs/README.md route for docs/${normalized}`);
    }
  }
}

const prTemplate = text(".github/pull_request_template.md");
const agentsGuide = text("AGENTS.md");
const requiredPrTemplateSnippets = [
  "## Merge 소유권",
  "`docs/conventions.md`의 Merge 규칙을 확인함",
  "최종 merge 실행은 사용자가 직접 하거나",
  "추천 merge 방식",
];

for (const snippet of requiredPrTemplateSnippets) {
  if (!prTemplate.includes(snippet)) {
    fail(`.github/pull_request_template.md: missing merge ownership snippet: ${snippet}`);
  }
}

const requiredAgentsSnippets = [
  "## Automatic Trigger Rules",
  "사용자는 스킬 이름이나 하네스 절차 이름을 기억할 필요가 없다.",
  "dependency, package script, 테스트 러너",
  "public contract, repository interface, schema, migration, package export 이름",
  "`@architecture`, `@conventions`, `@playbook`",
  "merge-ready 상태에서 멈춘다.",
];

for (const snippet of requiredAgentsSnippets) {
  if (!agentsGuide.includes(snippet)) {
    fail(`AGENTS.md: missing automatic trigger rule snippet: ${snippet}`);
  }
}

const architecture = text("docs/architecture.md");
const conventions = text("docs/conventions.md");
const rootPackage = json("package.json");
const webPackage = json("apps/web/package.json");
const corePackage = json("packages/core/package.json");
const dbPackage = json("packages/db/package.json");
const coreIndex = text("packages/core/src/index.ts");

const requiredArchitectureSnippets = [
  [rootPackage.packageManager?.startsWith("pnpm@"), "| 패키지 관리 | PNPM Workspaces |", "PNPM workspace package manager"],
  [hasPackage(webPackage, "next"), "| 웹 | Next.js App Router, React, TypeScript |", "Next.js web stack"],
  [hasPackage(dbPackage, "pg"), "| 데이터베이스 | PostgreSQL |", "PostgreSQL dependency"],
  [hasPackage(dbPackage, "drizzle-orm"), "| ORM | Drizzle ORM |", "Drizzle dependency"],
  [
    hasPackage(rootPackage, "vitest") ||
      [webPackage, corePackage, dbPackage].some((pkg) => pkg.scripts?.test?.includes("vitest")),
    "| 테스트 러너 | Vitest |",
    "Vitest test runner",
  ],
  [
    coreIndex.includes("IndicatorObservationRepository"),
    "초기 지표 관측 저장소 계약은 `IndicatorObservationRepository`다.",
    "IndicatorObservationRepository boundary",
  ],
];

for (const [condition, snippet, label] of requiredArchitectureSnippets) {
  if (condition && !architecture.includes(snippet)) {
    fail(`docs/architecture.md: missing technology/boundary sync for ${label}`);
  }
}

for (const [path, pkg] of [
  ["apps/web/package.json", webPackage],
  ["packages/core/package.json", corePackage],
  ["packages/db/package.json", dbPackage],
]) {
  if (pkg.scripts?.test && !pkg.scripts.test.includes("vitest")) {
    fail(`${path}: package test script must use Vitest`);
  }
}

if (hasPackage(rootPackage, "vitest") && !conventions.includes("테스트 러너는 Vitest를 기본값으로 사용한다")) {
  fail("docs/conventions.md: missing Vitest test runner convention");
}

if (errors.length > 0) {
  console.error(`Documentation harness failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Documentation harness passed: ${markdownFiles.length} Markdown files, ${roles.size} role aliases.`);
