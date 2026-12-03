#!/usr/bin/env node
// install.mjs: the last step of init.mjs. Installs the components pinned in vendor.json
// (BMAD, graphify) by running their `install` command in the project.
//
//   node scripts/install.mjs [--install recommended|off] [--root <dir>]
//
// With a terminal and no --install it asks (default yes); without a terminal it installs
// nothing and prints the commands. A component already at its pinned version is left alone.
// A missing prerequisite or a failed install is a message, not an error.
// A component's `restore` paths are put back as they were after its install: graphify's
// installer also edits CLAUDE.md and .claude/settings.json, which the template owns.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const args = process.argv.slice(2);
function take(flag) {
  const i = args.indexOf(flag);
  return i === -1 ? undefined : args.splice(i, 2)[1];
}
const root = resolve(take("--root") ?? process.cwd());
const mode = take("--install");
if (mode !== undefined && !["recommended", "off"].includes(mode)) {
  console.error("--install must be recommended or off");
  process.exit(2);
}

const vendorFile = join(root, "vendor.json");
if (!existsSync(vendorFile)) {
  console.log("install: skipped: no vendor.json");
  process.exit(0);
}
const components = Object.entries(JSON.parse(readFileSync(vendorFile, "utf8")).components);

const verifyArgs = [join(import.meta.dirname, "vendor.mjs"), "verify", "--root", root];
// The names of the components vendor.mjs reports as installed at their pinned version.
function atPin() {
  const { stdout } = spawnSync(process.execPath, verifyArgs, { encoding: "utf8" });
  const lines = stdout.split(/\r?\n/);
  return new Set(components.filter(([n, c]) => lines.includes(`${n} ${c.version}: ok`)).map(([n]) => n));
}

// `shell` so that Windows also finds the .cmd shims that npm and pipx write.
const has = (tool) => spawnSync(`${tool} --version`, { shell: true, stdio: "ignore" }).status === 0;

// Which command to run for a component, or what is missing to run it.
const PREREQUISITES = {
  bmad: (c) => {
    const missing = [];
    if (Number(process.versions.node.split(".")[0]) < 22) missing.push("Node 22+");
    // uv downloads Python 3.11+ itself; check.mjs reports when it cannot.
    if (!has("uv")) missing.push("uv");
    return missing.length ? { missing: missing.join(" and ") } : { command: c.install };
  },
  graphify: (c) => {
    if (has("uv")) return { command: c.install };
    if (c.installWithPipx && has("pipx")) return { command: c.installWithPipx };
    return { missing: "uv or pipx" };
  },
};

function later(c, log = console.log) {
  log(`  run it later: ${c.install}`);
  if (c.restore) log(`  then undo its changes to: ${c.restore.join(", ")}`);
}

function snapshot(paths) {
  return paths.map((path) => {
    const file = resolve(root, path);
    const rel = relative(root, file);
    if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`restore path "${path}" is outside the project`);
    return [file, existsSync(file) ? readFileSync(file) : null];
  });
}
function restore(saved) {
  for (const [file, bytes] of saved) {
    if (bytes === null) rmSync(file, { force: true });
    else writeFileSync(file, bytes);
  }
}

// True when the command ran, whether or not it succeeded.
function install(name, c) {
  const { command, missing } = PREREQUISITES[name]?.(c) ?? { command: c.install };
  if (missing) {
    console.log(`${name}: skipped, missing ${missing}`);
    later(c);
    return false;
  }
  let saved;
  try {
    saved = snapshot(c.restore ?? []);
  } catch (e) {
    console.warn(`warning: ${name}: not installed: ${e.message}`);
    return false;
  }
  console.log(`${name}: ${command}`);
  // npm_config_yes: npx does not stop to ask before it downloads the pinned package.
  const r = spawnSync(command, { cwd: root, shell: true, stdio: "inherit", env: { ...process.env, npm_config_yes: "true" } });
  restore(saved);
  if (saved.length) console.log(`${name}: kept ${c.restore.join(", ")} as before`);
  if (r.status !== 0) {
    console.warn(`warning: ${name}: the install failed`);
    later(c, console.warn);
  }
  return true;
}

async function wanted(pending) {
  if (mode) return mode === "recommended";
  if (!(process.stdin.isTTY && process.stdout.isTTY)) return false;
  console.log("\nPinned components not installed yet:");
  for (const [name, c] of pending) console.log(`  ${name} ${c.version}: ${c.install}`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^(y|yes)?$/i.test((await rl.question("Install them now? [Y/n] ")).trim());
  } catch {
    return false;
  } finally {
    rl.close();
  }
}

const before = atPin();
for (const [name] of components.filter(([n]) => before.has(n))) console.log(`${name}: already installed`);
const pending = components.filter(([n]) => !before.has(n));

if (pending.length) {
  if (await wanted(pending)) {
    // map, not some: every component gets its turn.
    const ran = pending.map(([name, c]) => install(name, c));
    if (ran.includes(true)) spawnSync(process.execPath, verifyArgs, { stdio: "inherit" });
  } else {
    console.log("install: skipped");
    for (const [name, c] of pending) {
      console.log(`${name}:`);
      later(c);
    }
  }
}

if (components.some(([n]) => n === "bmad") && !atPin().has("bmad")) {
  console.log("BMAD is not installed: the CI dev loop and review need BMAD.");
}
console.log("Commit the installed files: CI runs the BMAD skills from the checkout.");
