#!/usr/bin/env node
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const environments = {
  dev: {
    projectName: "peak-detective-dev",
    exampleEnv: ".env.dev.example",
    env: ".env.dev",
    files: ["docker-compose.yml", "docker-compose.dev.yml"],
  },
  prod: {
    projectName: "peak-detective-prod",
    exampleEnv: ".env.prod.example",
    env: ".env.prod",
    files: ["docker-compose.yml"],
  },
};

const [target, command, ...rest] = process.argv.slice(2);

if (target !== "dev" && target !== "prod") {
  fail("Usage: node scripts/ops/compose.mjs <dev|prod> <config|services|up|down|ps|logs|job> [args]");
}

if (command === undefined) {
  fail("Missing compose command.");
}

const envFile = selectEnvFile(target, command);
const withScheduler = target === "prod" || rest.includes("--with-scheduler");
const filteredRest = rest.filter((arg) => arg !== "--with-scheduler");

switch (command) {
  case "config":
    runCompose(target, envFile, withScheduler, ["config", ...filteredRest]);
    break;
  case "services":
    runCompose(target, envFile, withScheduler, ["config", "--services", ...filteredRest]);
    break;
  case "up":
    runUp(target, envFile, filteredRest);
    break;
  case "down":
    runDown(target, envFile, filteredRest);
    break;
  case "ps":
    runCompose(target, envFile, withScheduler, ["ps", ...filteredRest]);
    break;
  case "logs":
    runCompose(target, envFile, withScheduler, ["logs", "-f", "--tail=200", ...filteredRest]);
    break;
  case "job":
    runDevJob(target, envFile, filteredRest);
    break;
  default:
    fail(`Unknown compose command: ${command}`);
}

function runUp(target, envFile, services) {
  if (target === "prod" && !existsSync(join(repoRoot, environments.prod.env))) {
    fail(".env.prod is required before running production up.");
  }

  const requestedServices = services.length > 0
    ? services
    : target === "dev"
      ? ["web", "postgres", "valkey"]
      : [];
  runCompose(target, envFile, target === "prod", [
    "up",
    "-d",
    "--build",
    "--remove-orphans",
    ...requestedServices,
  ]);
}

function runDown(target, envFile, services) {
  if (target !== "dev") {
    fail("prod down is intentionally not wrapped. Use an explicit docker compose command during a planned maintenance window.");
  }

  runCompose(target, envFile, false, ["down", ...services]);
}

function runDevJob(target, envFile, args) {
  if (target !== "dev") {
    fail("prod job is intentionally not wrapped. Use an explicit production command during a planned maintenance window.");
  }

  const [job, ...jobArgs] = args;
  if (job !== "market-strip") {
    fail("Supported dev jobs: market-strip");
  }

  runCompose("dev", envFile, true, [
    "run",
    "--rm",
    "scheduler",
    "pnpm",
    "--filter",
    "@peak-detective/jobs",
    "market-strip:warm",
    ...jobArgs,
  ]);
}

function runCompose(target, envFile, includeScheduler, args) {
  const composeArgs = [
    "compose",
    ...environments[target].files.flatMap((file) => ["-f", file]),
    "--project-name",
    environments[target].projectName,
    "--env-file",
    envFile,
  ];
  if (includeScheduler) {
    composeArgs.push("--profile", "scheduler");
  }
  composeArgs.push(...args);

  const result = spawnSync("docker", composeArgs, {
    cwd: repoRoot,
    stdio: "inherit",
  });

  process.exit(result.status ?? 1);
}

function selectEnvFile(target, command) {
  const environment = environments[target];
  const realEnvPath = join(repoRoot, environment.env);
  const exampleEnvPath = join(repoRoot, environment.exampleEnv);

  if (existsSync(realEnvPath)) {
    return environment.env;
  }

  if (target === "prod" && command === "up") {
    fail(".env.prod is required before running production up.");
  }

  if (!existsSync(exampleEnvPath)) {
    fail(`Missing env example: ${environment.exampleEnv}`);
  }

  return environment.exampleEnv;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
