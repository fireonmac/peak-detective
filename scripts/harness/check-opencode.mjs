import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const root = process.cwd();
const errors = [];
const opencodeHome = mkdtempSync(resolve(tmpdir(), "opencode-check-"));
const opencodeEnv = {
  ...process.env,
  XDG_CONFIG_HOME: opencodeHome,
  XDG_DATA_HOME: opencodeHome,
  XDG_STATE_HOME: opencodeHome,
};
const requiredFiles = [
  ".opencode/skills/project-context/SKILL.md",
  ".opencode/skills/advisory-review/SKILL.md",
  ".opencode/agents/advisory-reviewer.md",
  ".opencode/commands/task.md",
  ".opencode/commands/verify.md",
  ".opencode/commands/review.md",
];

function fail(message) {
  errors.push(message);
}

for (const file of requiredFiles) {
  if (!existsSync(resolve(root, file))) fail(`${file}: missing OpenCode adapter`);
}

let config;
try {
  config = JSON.parse(readFileSync(resolve(root, "opencode.json"), "utf8"));
} catch (error) {
  fail(`opencode.json: ${error.message}`);
}

if (config) {
  if (config.$schema !== "https://opencode.ai/config.json") fail("opencode.json: missing official schema");
  if (config.share !== "disabled") fail("opencode.json: sharing must be disabled");
  if (config.permission?.external_directory !== "deny") fail("opencode.json: external_directory must be denied");
  if (config.permission?.bash?.["git push*"] !== "deny") fail("opencode.json: git push must be denied");
  for (const command of ["git reset*", "git clean*", "rm *", "sudo *"]) {
    if (config.permission?.bash?.[command] !== "deny") fail(`opencode.json: ${command} must be denied`);
  }
  if (!config.provider?.ollama?.models?.["qwen3.6:27b"]) {
    fail("opencode.json: advisory Ollama model is missing");
  }
}

const packageJson = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
if (!packageJson.devDependencies?.["opencode-ai"]) fail("package.json: opencode-ai must be pinned as a devDependency");
if (!packageJson.scripts?.["opencode:check"]) fail("package.json: opencode:check script is missing");

const opencode = resolve(root, "node_modules/.bin/opencode");
if (!existsSync(opencode)) {
  fail("node_modules/.bin/opencode: run pnpm install --frozen-lockfile");
} else {
  const configCheck = spawnSync(opencode, ["debug", "config"], {
    cwd: root,
    encoding: "utf8",
    env: opencodeEnv,
  });
  if (configCheck.status !== 0) fail(`opencode debug config: ${configCheck.stderr.trim() || "failed"}`);

  const skillCheck = spawnSync(opencode, ["debug", "skill"], {
    cwd: root,
    encoding: "utf8",
    env: opencodeEnv,
  });
  if (skillCheck.status !== 0) {
    fail(`opencode debug skill: ${skillCheck.stderr.trim() || "failed"}`);
  } else {
    for (const skill of ["project-context", "advisory-review"]) {
      if (!skillCheck.stdout.includes(`\"name\": \"${skill}\"`)) fail(`opencode debug skill: ${skill} not discovered`);
    }
  }

  const modelsCheck = spawnSync(opencode, ["models", "ollama"], {
    cwd: root,
    encoding: "utf8",
    env: opencodeEnv,
  });
  if (modelsCheck.status !== 0) {
    fail(`opencode models ollama: ${modelsCheck.stderr.trim() || "failed"}`);
  } else if (!modelsCheck.stdout.includes("ollama/qwen3.6:27b")) {
    fail("opencode models ollama: advisory model qwen3.6:27b not listed");
  }
}

if (errors.length) {
  console.error(`OpenCode harness failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`OpenCode harness passed: ${requiredFiles.length} adapters and project policy validated.`);
