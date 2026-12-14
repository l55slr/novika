#!/usr/bin/env node

import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, relative, resolve } from "node:path";
import { spawn } from "node:child_process";
import { confirm, select } from "@inquirer/prompts";

interface OutdatedPackage {
  current?: string;
  wanted?: string;
  latest?: string;
}

interface PackageManifest {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

type OutdatedReport = Record<string, OutdatedPackage>;

interface CommandResult {
  error?: Error;
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut?: boolean;
}

const CHECK_SCRIPTS = ["test", "build"] as const;
const EXCLUDED_DIRS = new Set(["node_modules", ".git", ".next", ".cache", "coverage", "dist"]);
const ALL_DEPENDENCIES = "__all_dependencies__";

interface DependencyCandidate {
  name: string;
  current: string;
  candidate: string;
}

async function chooseAction(): Promise<"check" | "install" | "cancel"> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return "check";

  const action = await select({
    message: "What would you like to do?",
    choices: [
      { name: "Check updates", value: "check" },
      {
        name: "Check updates, then install the ones that pass",
        value: "install",
      },
      { name: "Cancel", value: "cancel" },
    ],
  });

  if (action === "install") return "install";
  if (action === "cancel") return "cancel";
  return "check";
}

function printHelp(): void {
  console.log(`Novika — check npm dependency updates before applying them

Usage:
  novika [project-directory]

Options:
  -h, --help    Show this help

In an interactive terminal, choose to check updates or check and install passing
updates. Candidate versions are tested in temporary copies first. Any updates
to the project require your confirmation.`);
}

function parseObject<T>(text: string, description: string): T {
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read ${description}: ${detail}`);
  }
}

async function chooseDependencies(
  entries: [string, OutdatedPackage][],
): Promise<{ names: string[]; all: boolean }> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return { names: entries.map(([name]) => name), all: true };
  }

  const selected = await select({
    message: "What would you like to check?",
    instructions: {
      navigation: "Use ↑/↓ to choose an option, then press Enter",
      pager: "",
    },
    choices: [
      { name: "All outdated dependencies", value: ALL_DEPENDENCIES },
      ...entries.map(([name]) => ({ name, value: name })),
    ],
  });

  if (selected === ALL_DEPENDENCIES) return { names: entries.map(([name]) => name), all: true };
  return { names: [selected], all: false };
}

async function choosePassingUpdates(
  passing: DependencyCandidate[],
  allWereSelected: boolean,
): Promise<DependencyCandidate[]> {
  if (!allWereSelected) {
    return [passing[0]!];
  }

  const choice = await select({
    message: "Which passing updates would you like to apply?",
    instructions: {
      navigation: "Use ↑/↓ to choose an option, then press Enter",
      pager: "",
    },
    choices: [
      { name: `All ${passing.length} dependencies that passed`, value: ALL_DEPENDENCIES },
      ...passing.map(({ name }) => ({ name, value: name })),
      { name: "Leave the project unchanged", value: "__leave_unchanged__" },
    ],
  });

  if (choice === "__leave_unchanged__") return [];
  if (choice === ALL_DEPENDENCIES) return passing;
  return passing.filter(({ name }) => name === choice);
}

function runCommand(
  command: string,
  args: string[],
  cwd: string,
  timeout = 5 * 60 * 1000,
): Promise<CommandResult> {
  return new Promise((resolveResult) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const child = spawn(command, args, { cwd, windowsHide: true });
    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    }, timeout);

    const finish = (result: CommandResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      resolveResult({ ...result, stdout, stderr, timedOut });
    };

    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
      if (stdout.length > 20 * 1024 * 1024) stdout = stdout.slice(-20 * 1024 * 1024);
    });
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
      if (stderr.length > 20 * 1024 * 1024) stderr = stderr.slice(-20 * 1024 * 1024);
    });
    child.on("error", (error) => finish({ error, status: null, stdout, stderr }));
    child.on("close", (status) => finish({ status, stdout, stderr }));
  });
}

async function withSpinner(label: string, action: () => Promise<CommandResult>): Promise<CommandResult> {
  if (!process.stdout.isTTY) {
    console.log(`  ${label}...`);
    const result = await action();
    const state = result.error || result.status !== 0 ? "failed" : "done";
    console.log(`  ${state}: ${label}`);
    return result;
  }

  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let frame = 0;
  process.stdout.write(`  ${frames[frame]} ${label}`);
  const interval = setInterval(() => {
    frame = (frame + 1) % frames.length;
    process.stdout.write(`\r  ${frames[frame]} ${label}`);
  }, 100);

  try {
    const result = await action();
    clearInterval(interval);
    const state = result.error || result.status !== 0 ? "✗" : "✓";
    process.stdout.write(`\r  ${state} ${label}   \n`);
    return result;
  } catch (error) {
    clearInterval(interval);
    process.stdout.write(`\r  ✗ ${label}   \n`);
    throw error;
  }
}

function explainFailure(
  phase: string,
  detail: string,
  dependencyName: string,
  candidateVersion: string,
  currentVersion: string,
): { reason: string; nextStep: string } {
  const lines = detail
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const text = detail.toLowerCase();

  if (/eresolve|could not resolve dependency/.test(text)) {
    const peerLine = lines.find((line) => /peer(?:Optional)?\s+\S+@["']/i.test(line));
    const peer = peerLine?.match(/peer(?:Optional)?\s+(\S+)@["'](.+?)["']\s+from\s+(\S+)/i);
    if (peer) {
      const [, peerName, peerRange, requiringPackage] = peer;
      const mismatch = peerName === dependencyName
        ? ` ${candidateVersion} is outside that range.`
        : "";
      return {
        reason: `npm found a peer-dependency conflict: ${requiringPackage} requires ${peerName} ${peerRange}.${mismatch}`,
        nextStep: `Try a compatible ${peerName} version, or keep ${dependencyName} at ${currentVersion}.`,
      };
    }
    return {
      reason: "npm could not resolve compatible dependency requirements. The candidate was not tested.",
      nextStep: "Review the npm peer-dependency conflict and update compatible packages together.",
    };
  }

  if (/econnreset|enotfound|etimedout|network|fetch failed|eai_again/.test(text)) {
    return {
      reason: "npm could not reach the package registry, so the candidate was not tested.",
      nextStep: "Check your internet or registry connection, then run the check again.",
    };
  }

  if (/ebadengine|unsupported engine/.test(text)) {
    return {
      reason: "The candidate or one of its packages requires a different Node.js or npm version.",
      nextStep: "Check the package's engine requirements before trying this update again.",
    };
  }

  if (/timed out/.test(text)) {
    return {
      reason: `The ${phase} step took longer than the allowed time.`,
      nextStep: "Retry the check; if it times out again, inspect the project command or network connection.",
    };
  }

  if (phase === "install candidate") {
    return {
      reason: "npm could not install this candidate, so no project checks ran.",
      nextStep: "Review the package's install error and version requirements, then retry.",
    };
  }

  const cause = lines.find((line) => /error TS\d+|cannot find module|module not found|\bError:|failed/i.test(line));
  const shortCause = cause ? ` First error: ${cause.replace(/^npm (?:error|warn)\s*/i, "")}` : "";
  return {
    reason: `The update installed, but the project's ${phase} check failed.${shortCause} This does not prove the update caused the failure; the original version was not checked for comparison.`,
    nextStep: `Run ${phase} on the original project to compare, then inspect the reported error.`,
  };
}

function isExcluded(sourcePath: string, projectDir: string): boolean {
  const parts = relative(projectDir, sourcePath).split(/[\\/]/);
  return parts.some((part) => EXCLUDED_DIRS.has(part));
}

function makeProjectCopy(projectDir: string): string {
  const tempDir = mkdtempSync(resolve(tmpdir(), "novika-"));
  try {
    cpSync(projectDir, tempDir, {
      recursive: true,
      dereference: false,
      filter: (source) => !isExcluded(source, projectDir),
    });
    return tempDir;
  } catch (error) {
    rmSync(tempDir, { recursive: true, force: true });
    throw error;
  }
}

async function checkDependency(
  projectDir: string,
  dependencyName: string,
  latestVersion: string | undefined,
  scripts: Record<string, string> | undefined,
): Promise<{ passed: string[]; failed?: string; detail?: string; noChecks: boolean }> {
  const tempProject = makeProjectCopy(projectDir);
  try {
    const candidate = latestVersion ? `${dependencyName}@${latestVersion}` : `${dependencyName}@latest`;
    const install = await withSpinner(
      `Installing ${candidate} in a temporary copy`,
      () => runCommand(
        "npm",
        ["install", "--no-save", "--package-lock=false", "--ignore-scripts", candidate],
        tempProject,
        10 * 60 * 1000,
      ),
    );
    if (install.error || install.status !== 0) {
      return {
        passed: [],
        failed: "install candidate",
        detail: install.timedOut
          ? "Timed out while installing the candidate."
          : install.error?.message ?? (`${install.stderr}\n${install.stdout}`.trim() || "npm install failed"),
        noChecks: false,
      };
    }

    const checks = CHECK_SCRIPTS.filter((script) => Boolean(scripts?.[script]));
    if (checks.length === 0) return { passed: [], noChecks: true };

    const passed: string[] = [];
    for (const script of checks) {
      const result = await withSpinner(
        `Running ${script} check`,
        () => runCommand("npm", ["run", script], tempProject),
      );
      if (result.error || result.status !== 0) {
        return {
          passed,
          failed: `npm run ${script}`,
          detail: result.timedOut
            ? `Timed out while running npm run ${script}.`
            : result.error?.message ?? (`${result.stderr}\n${result.stdout}`.trim() || `Command exited with status ${result.status}`),
          noChecks: false,
        };
      }
      passed.push(script);
    }
    return { passed, noChecks: false };
  } finally {
    rmSync(tempProject, { recursive: true, force: true });
  }
}

async function applyUpdates(
  projectDir: string,
  lockfile: string,
  updates: DependencyCandidate[],
): Promise<"applied" | "declined" | "failed"> {
  console.log("\nUpdates to apply:");
  for (const update of updates) {
    console.log(`  ${update.name}: ${update.current} → ${update.candidate}`);
  }
  console.log(`This will change package.json and ${lockfile}.`);

  const confirmed = await confirm({
    message: updates.length === 1
      ? `Update this dependency and change package.json and ${lockfile}?`
      : `Apply these ${updates.length} updates and change package.json and ${lockfile}?`,
    default: false,
  });
  if (!confirmed) {
    console.log("No updates applied. Project files were not changed.");
    return "declined";
  }

  const packageJsonPath = resolve(projectDir, "package.json");
  const lockfilePath = resolve(projectDir, lockfile);
  const originalPackageJson = readFileSync(packageJsonPath);
  const originalLockfile = readFileSync(lockfilePath);
  const packages = updates.map(({ name, candidate }) => `${name}@${candidate}`);
  const result = await withSpinner(
    `Applying ${updates.length} update${updates.length === 1 ? "" : "s"}`,
    () => runCommand("npm", ["install", ...packages], projectDir, 10 * 60 * 1000),
  );

  if (result.error || result.status !== 0) {
    writeFileSync(packageJsonPath, originalPackageJson);
    writeFileSync(lockfilePath, originalLockfile);
    const detail = result.timedOut
      ? "Timed out while applying updates."
      : result.error?.message ?? `${result.stderr}\n${result.stdout}`.trim();
    const explanation = explainFailure("install candidate", detail, updates[0]!.name, updates[0]!.candidate, updates[0]!.current);
    console.error(`Could not apply the updates. Restored package.json and ${lockfile}.`);
    console.error(`Reason: ${explanation.reason}`);
    console.error("The installed node_modules folder may need repair with `npm install`.");
    return "failed";
  }

  console.log("Updates applied. Review the project checks and commit the dependency-file changes when ready.");
  return "applied";
}

async function run(): Promise<number> {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    return 0;
  }
  if (args.length > 1) {
    console.error("Please pass at most one project directory. Use --help for usage.");
    return 2;
  }

  const projectDir = resolve(args[0] ?? process.cwd());
  const packageJsonPath = resolve(projectDir, "package.json");
  if (!existsSync(packageJsonPath)) {
    console.error(`No package.json found in ${projectDir}`);
    return 2;
  }

  let manifest: PackageManifest;
  try {
    manifest = parseObject<PackageManifest>(readFileSync(packageJsonPath, "utf8"), "package.json");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  const packageName = manifest.name ?? basename(projectDir);
  const lockfile = ["package-lock.json", "npm-shrinkwrap.json"].find((file) =>
    existsSync(resolve(projectDir, file)),
  );
  if (!lockfile) {
    console.error("No npm lockfile found. Create package-lock.json with `npm install` first.");
    return 2;
  }

  let action: "check" | "install" | "cancel";
  try {
    action = await chooseAction();
  } catch (error) {
    if (error instanceof Error && error.name === "ExitPromptError") {
      console.log("Cancelled. Project files were not changed.");
      return 0;
    }
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (action === "cancel") {
    console.log("Cancelled. Project files were not changed.");
    return 0;
  }

  console.log(`Project: ${packageName}`);
  console.log(action === "check"
    ? "Mode: CHECK — after results, you can choose whether to apply passing updates."
    : "Mode: CHECK, THEN INSTALL — nothing changes until you confirm the final updates.");
  console.log("Candidate versions are installed in temporary copies, then those copies are deleted.\n");
  console.log("Checking available updates...");
  const outdated = await withSpinner(
    "Checking npm registry for outdated packages",
    () => runCommand("npm", ["outdated", "--json"], projectDir),
  );
  if (outdated.error) {
    console.error(`Could not run npm: ${outdated.error.message}`);
    return 2;
  }

  let report: OutdatedReport;
  try {
    report = outdated.stdout.trim() ? parseObject<OutdatedReport>(outdated.stdout, "npm's outdated report") : {};
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    if (outdated.stderr.trim()) console.error(outdated.stderr.trim());
    return 2;
  }

  const directDependencies = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ]);
  const entries = Object.entries(report)
    .filter(([name]) => directDependencies.has(name))
    .sort(([a], [b]) => a.localeCompare(b));

  if (entries.length === 0) {
    console.log("No outdated direct dependencies found.");
    console.log(`Project files were not changed. (Using ${lockfile}.)`);
    return 0;
  }

  let dependencySelection: { names: string[]; all: boolean };
  try {
    dependencySelection = await chooseDependencies(entries);
  } catch (error) {
    if (error instanceof Error && error.name === "ExitPromptError") {
      console.log("Selection cancelled. Project files were not changed.");
      return 0;
    }
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  const selectedSet = new Set(dependencySelection.names);
  const selectedEntries = entries.filter(([name]) => selectedSet.has(name));

  console.log(`\nChecking ${selectedEntries.length} of ${entries.length} outdated ${entries.length === 1 ? "dependency" : "dependencies"} in temporary copies.\n`);

  let failedCount = 0;
  let unverifiedCount = 0;
  const passingUpdates: DependencyCandidate[] = [];
  for (const [index, [name, versions]] of selectedEntries.entries()) {
    const current = versions.current ?? "unknown";
    const candidate = versions.latest ?? "latest";
    console.log(`[${index + 1}/${selectedEntries.length}] ${name}: ${current} → ${candidate}`);
    try {
      const result = await checkDependency(projectDir, name, versions.latest, manifest.scripts);
      if (result.failed) {
        failedCount += 1;
        console.log(`  ✗ Could not verify ${name}@${candidate}`);
        const explanation = explainFailure(
          result.failed,
          result.detail ?? "",
          name,
          candidate,
          current,
        );
        console.log(`  Reason: ${explanation.reason}`);
        console.log(`  Next: ${explanation.nextStep}`);
      } else if (result.noChecks) {
        unverifiedCount += 1;
        console.log("  ? Installed in copy; no test or build script was found, so update is unverified.");
      } else {
        passingUpdates.push({ name, current, candidate });
        console.log(`  ✓ Passed: ${result.passed.map((script) => `npm run ${script}`).join(", ")}`);
      }
    } catch (error) {
      failedCount += 1;
      console.log(`  ✗ Could not create/check temporary copy: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log(`\nFinished: ${selectedEntries.length - failedCount - unverifiedCount} passed, ${failedCount} failed, ${unverifiedCount} unverified.`);
  if (passingUpdates.length === 0) {
    console.log("No updates passed all configured checks, so nothing can be applied.");
    return failedCount > 0 ? 1 : 0;
  }

  let updatesToApply = passingUpdates;
  if (action === "check") {
    try {
      updatesToApply = await choosePassingUpdates(passingUpdates, dependencySelection.all);
    } catch (error) {
      if (error instanceof Error && error.name === "ExitPromptError") {
        console.log("Selection cancelled. Project files were not changed.");
        return 0;
      }
      console.error(error instanceof Error ? error.message : String(error));
      return 2;
    }
  }
  if (updatesToApply.length === 0) {
    console.log("No updates selected. Project files were not changed.");
    return failedCount > 0 ? 1 : 0;
  }

  const applyResult = await applyUpdates(projectDir, lockfile, updatesToApply);
  return applyResult === "failed" ? 1 : failedCount > 0 ? 1 : 0;
}

run()
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  });
