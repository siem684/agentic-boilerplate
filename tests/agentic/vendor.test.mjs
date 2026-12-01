import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const SCRIPT = fileURLToPath(new URL("../../scripts/vendor.mjs", import.meta.url));

function setup(installedText) {
  const root = mkdtempSync(join(tmpdir(), "vendor-test-"));
  writeFileSync(
    join(root, "vendor.json"),
    JSON.stringify({
      schemaVersion: 1,
      components: {
        demo: {
          version: "1.2.3",
          source: { type: "npm", package: "demo" },
          install: "npx demo@1.2.3 install",
          detect: { file: "_demo/manifest.yaml", pattern: "version:\\s*(\\S+)" },
        },
      },
    })
  );
  if (installedText !== undefined) {
    mkdirSync(join(root, "_demo"));
    writeFileSync(join(root, "_demo/manifest.yaml"), installedText);
  }
  return root;
}
const run = (root, ...args) =>
  spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], { encoding: "utf8" });

test("list prints name, pinned version and source", () => {
  const root = setup();
  const r = run(root, "list");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /demo\s+1\.2\.3\s+npm:demo/);
  rmSync(root, { recursive: true });
});

test("verify passes when installed version equals the pin", () => {
  const root = setup("installation:\n  version: 1.2.3\n");
  const r = run(root, "verify");
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /demo 1\.2\.3: ok/);
  rmSync(root, { recursive: true });
});

test("verify fails on a different installed version and prints the install command", () => {
  const root = setup("version: 1.0.0\n");
  const r = run(root, "verify");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /installed 1\.0\.0, pinned 1\.2\.3/);
  assert.match(r.stdout, /npx demo@1\.2\.3 install/);
  rmSync(root, { recursive: true });
});

test("verify fails when the component is not installed and prints the install command", () => {
  const root = setup();
  const r = run(root, "verify");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /not installed/);
  assert.match(r.stdout, /npx demo@1\.2\.3 install/);
  rmSync(root, { recursive: true });
});

// The real vendor.json, so these tests exercise the BMAD detect rules that ship.
const REAL_VENDOR = fileURLToPath(new URL("../../vendor.json", import.meta.url));

function setupBmad(files) {
  const root = mkdtempSync(join(tmpdir(), "vendor-bmad-test-"));
  writeFileSync(join(root, "vendor.json"), readFileSync(REAL_VENDOR, "utf8"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}
const V7_TOML = '[bmod]\ncode = "method"\nversion = "7.0.0"\nrequired_skills = [{ skill = "bmad", version = "7.0.0" }]\n';
// Either "ok" (the pin matches) or "installed X, pinned Y": both report the installed version.
const reports = (stdout, v) => new RegExp(`bmad( ${v.replaceAll(".", "\\.")}: ok|: installed ${v.replaceAll(".", "\\.")},)`).test(stdout);

test("verify reports the version of a BMAD v6 install", () => {
  const root = setupBmad({ "_bmad/_config/manifest.yaml": "installation:\n  version: 6.9.0\n" });
  const r = run(root, "verify");
  assert.ok(reports(r.stdout, "6.9.0"), r.stdout);
  rmSync(root, { recursive: true });
});

test("verify reports the version of a linked BMAD v7 install", () => {
  const root = setupBmad({ ".agents/skills/bmod-method/bmod.toml": V7_TOML });
  const r = run(root, "verify");
  assert.ok(reports(r.stdout, "7.0.0"), r.stdout);
  rmSync(root, { recursive: true });
});

test("verify reports the version of a copied BMAD v7 install", () => {
  const root = setupBmad({ ".claude/skills/bmod-method/bmod.toml": V7_TOML });
  const r = run(root, "verify");
  assert.ok(reports(r.stdout, "7.0.0"), r.stdout);
  rmSync(root, { recursive: true });
});

test("verify reports BMAD missing, with the install command, when neither layout is present", () => {
  const root = setupBmad({});
  const r = run(root, "verify");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /bmad: not installed/);
  assert.match(r.stdout, /npx bmad-method@\S+ install/);
  rmSync(root, { recursive: true });
});
