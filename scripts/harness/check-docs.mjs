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
  [/Antigravity/gi, "removed alternate runner reference"],
];

const unusedHarnessPaths = ["harness/templates", "harness/evals"];

for (const path of unusedHarnessPaths) {
  if (existsSync(resolve(root, path))) {
    fail(`${path}: remove unused harness artifact placeholder or wire it into CI/automation first`);
  }
}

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

for (const snippet of requiredPrTemplateSnippets) {
  if (!prTemplate.includes(snippet)) {
    fail(`.github/pull_request_template.md: missing merge ownership snippet: ${snippet}`);
  }
}

const requiredAgentsSnippets = [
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
