import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tempDir } from "./helpers/tmp.mjs";

const INIT_SCRIPT = fileURLToPath(new URL("../../scripts/init.mjs", import.meta.url));
const SCRIPT = fileURLToPath(new URL("../../scripts/check.mjs", import.meta.url));

function spawned() {
  const root = tempDir("check-test-");
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  writeFileSync(join(root, "CLAUDE.md"), "# {{PROJECT_NAME}}\n\n{{PROJECT_DESCRIPTION}}\n\nRun: {{CHECK_COMMANDS}}\n");
  writeFileSync(join(root, ".github/CODEOWNERS"), "/.github/ {{OWNER}}\n/docs/adr/ {{OWNER}}\n");
  writeFileSync(join(root, ".github/workflows/ci.yml"), "run: {{CHECK_COMMANDS}}\n");
  writeFileSync(join(root, "README.md"), "Uses `{{PLACEHOLDERS}}` in docs.\n");
  return root;
}
const run = (root, ...args) =>
  spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], { encoding: "utf8" });
const read = (root, f) => readFileSync(join(root, f), "utf8");

const init = (root) =>
  spawnSync(process.execPath, [INIT_SCRIPT, "--root", root, "--name", "Demo", "--description", "A demo app.", "--owner", "@acme", "--check", "npm test", "--offline"]);

test("check fails and names the files that still contain placeholders", () => {
  const root = spawned();
  const r = run(root, "--offline");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /CLAUDE\.md.*\{\{PROJECT_NAME\}\}/);
  assert.match(r.stdout, /CODEOWNERS/);
  assert.doesNotMatch(r.stdout, /README\.md/);
});

// v7 BMAD skills start with `uv run` and stop without it, so check flags a missing uv (#29).
const REAL_VENDOR = fileURLToPath(new URL("../../vendor.json", import.meta.url));
function withoutPath() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== "path"));
  env.PATH = tempDir("check-empty-path-");
  return env;
}
function withBmad() {
  const root = spawned();
  init(root);
  writeFileSync(join(root, "vendor.json"), readFileSync(REAL_VENDOR, "utf8"));
  mkdirSync(join(root, ".claude/skills/bmod-method"), { recursive: true });
  writeFileSync(join(root, ".claude/skills/bmod-method/bmod.toml"), '[bmod]\nversion = "7.1.0"\n');
  return root;
}

test("check flags a missing uv as blocking when BMAD is installed", () => {
  const root = withBmad();
  const r = spawnSync(process.execPath, [SCRIPT, "--root", root, "--offline"], { encoding: "utf8", env: withoutPath() });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /MISSING\s+uv/);
  assert.match(r.stdout, /Python 3\.11/);
});

test("check does not ask for uv when BMAD is not installed", () => {
  const root = spawned();
  init(root);
  const r = spawnSync(process.execPath, [SCRIPT, "--root", root, "--offline"], { encoding: "utf8", env: withoutPath() });
  assert.doesNotMatch(r.stdout, /MISSING\s+uv/);
});

test("check lists the secrets and variables to set, and passes placeholders after init", () => {
  const root = spawned();
  init(root);
  const r = run(root, "--offline");
  assert.match(r.stdout, /ANTHROPIC_API_KEY/);
  assert.match(r.stdout, /DEV_MODEL/);
  assert.match(r.stdout, /MAX_COST_USD_DEV/);
  assert.doesNotMatch(r.stdout, /placeholder.*CLAUDE\.md/i);
});
