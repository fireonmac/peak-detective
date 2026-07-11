#!/usr/bin/env node
import { copyFileSync, existsSync } from "node:fs";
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
  fail("Usage: node scripts/ops/compose.mjs <dev|prod> <config|services|start|up|down|ps|logs|job|jobs> [args]. job is dev-only; jobs is prod-only.");
}

if (command === undefined) {
  fail("Missing compose command.");
}

const envFile = command === "start"
  ? ensureStartEnvFile(target)
  : selectEnvFile(target, command);
const withScheduler = target === "prod" || rest.includes("--with-scheduler");
const filteredRest = rest.filter((arg) => arg !== "--with-scheduler");

switch (command) {
  case "config":
    runCompose(target, envFile, withScheduler, ["config", ...filteredRest]);
    break;
  case "services":
    runCompose(target, envFile, withScheduler, ["config", "--services", ...filteredRest]);
    break;
  case "start":
    runStart(target, envFile, filteredRest);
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
  case "jobs":
    runProdJobsStatus(target, envFile, filteredRest);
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
  prepareRuntimeStateForUp(target, envFile, target === "prod", requestedServices);
  runCompose(target, envFile, target === "prod", [
    "up",
    "-d",
    "--build",
    "--remove-orphans",
    ...requestedServices,
  ]);
}

function runStart(target, envFile, services) {
  const includeScheduler = target === "prod";
  runComposeStep(target, envFile, includeScheduler, ["config", "--quiet"]);

  const requestedServices = services.length > 0
    ? services
    : target === "dev"
      ? ["web", "postgres", "valkey"]
      : [];
  prepareRuntimeStateForUp(target, envFile, includeScheduler, requestedServices);
  runComposeStep(target, envFile, includeScheduler, [
    "up",
    "-d",
    "--build",
    "--remove-orphans",
    ...requestedServices,
  ]);
  runCompose(target, envFile, includeScheduler, ["ps"]);
}

function prepareRuntimeStateForUp(target, envFile, includeScheduler, requestedServices) {
  if (target === "dev") {
    prepareDevWebRuntimeState(envFile, includeScheduler, requestedServices);
    return;
  }

  prepareProdBuildRuntimeState(envFile, includeScheduler, requestedServices);
}

function prepareDevWebRuntimeState(envFile, includeScheduler, requestedServices) {
  if (!requestedServices.includes("web")) {
    return;
  }

  runComposeStep("dev", envFile, includeScheduler, ["stop", "web"]);
  runComposeStep("dev", envFile, includeScheduler, ["rm", "-f", "web"]);
  removeDockerVolumes([
    `${environments.dev.projectName}_web-node-modules`,
    `${environments.dev.projectName}_web-next-cache`,
  ]);
}

function prepareProdBuildRuntimeState(envFile, includeScheduler, requestedServices) {
  const buildableServices = prodBuildableServices(requestedServices);
  if (buildableServices.length === 0) {
    return;
  }

  runComposeStep("prod", envFile, includeScheduler, [
    "build",
    "--no-cache",
    ...buildableServices,
  ]);
}

function prodBuildableServices(requestedServices) {
  if (requestedServices.length === 0) {
    return ["web", "scheduler"];
  }

  return requestedServices.filter((service) => service === "web" || service === "scheduler");
}

function removeDockerVolumes(volumes) {
  for (const volume of volumes) {
    const result = spawnSync("docker", ["volume", "rm", volume], {
      cwd: repoRoot,
      stdio: "inherit",
    });

    if (result.status !== 0) {
      console.warn(`Skipped removing Docker volume ${volume}; it may not exist or may still be in use.`);
    }
  }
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
  const scriptsByJob = {
    "market-strip": "market-strip:warm",
    "insider-trades-sec": "ingest-insider-trades:sec",
    "hormuz-live-aisstream-smoke": "hormuz-live:smoke-aisstream",
  };
  const script = scriptsByJob[job];
  if (script === undefined) {
    fail("Supported dev jobs: market-strip, insider-trades-sec, hormuz-live-aisstream-smoke");
  }

  runCompose("dev", envFile, true, [
    "run",
    "--rm",
    "--build",
    "scheduler",
    "pnpm",
    "--filter",
    "@peak-detective/jobs",
    script,
    ...jobArgs,
  ]);
}

function runProdJobsStatus(target, envFile, args) {
  if (target !== "prod") {
    fail("dev jobs status is intentionally not wrapped because the dev scheduler is off by default.");
  }

  runCompose(target, envFile, true, [
    "run",
    "--rm",
    "--no-deps",
    "scheduler",
    "pnpm",
    "--filter",
    "@peak-detective/jobs",
    "scheduler:status",
    ...args,
  ]);
}

function runCompose(target, envFile, includeScheduler, args) {
  const status = runComposeStatus(target, envFile, includeScheduler, args);
  process.exit(status);
}

function runComposeStep(target, envFile, includeScheduler, args) {
  const status = runComposeStatus(target, envFile, includeScheduler, args);
  if (status !== 0) {
    process.exit(status);
  }
}

function runComposeStatus(target, envFile, includeScheduler, args) {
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

  return result.status ?? 1;
}

function ensureStartEnvFile(target) {
  const environment = environments[target];
  const realEnvPath = join(repoRoot, environment.env);
  const exampleEnvPath = join(repoRoot, environment.exampleEnv);

  if (existsSync(realEnvPath)) {
    return environment.env;
  }

  if (target === "prod") {
    fail(".env.prod is required before running production start.");
  }

  if (!existsSync(exampleEnvPath)) {
    fail(`Missing env example: ${environment.exampleEnv}`);
  }

  copyFileSync(exampleEnvPath, realEnvPath);
  console.log(`Created ${environment.env} from ${environment.exampleEnv}.`);
  return environment.env;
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
