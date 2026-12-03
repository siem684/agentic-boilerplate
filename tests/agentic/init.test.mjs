import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tempDir } from "./helpers/tmp.mjs";

const SCRIPT = fileURLToPath(new URL("../../scripts/init.mjs", import.meta.url));

function spawned() {
  const root = tempDir("init-test-");
  mkdirSync(join(root, ".github/workflows"), { recursive: true });
  writeFileSync(join(root, "CLAUDE.md"), "# {{PROJECT_NAME}}\n\n{{PROJECT_DESCRIPTION}}\n\nRun: {{CHECK_COMMANDS}}\n");
  writeFileSync(join(root, ".github/CODEOWNERS"), "/.github/ {{OWNER}}\n/docs/adr/ {{OWNER}}\n");
  writeFileSync(join(root, ".github/workflows/ci.yml"), "run: {{CHECK_COMMANDS}}\n");
  writeFileSync(join(root, "README.md"), "Uses `{{PLACEHOLDERS}}` in docs.\n");
  writeLayers(root, [".github/workflows/template-ci.yml"]);
  return root;
}
// init reads the template-only paths from layers.json.
function writeLayers(root, templateOnly) {
  writeFileSync(join(root, "layers.json"), JSON.stringify({ layers: { "template-only": { paths: templateOnly } } }));
}
const run = (root, ...args) =>
  spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], { encoding: "utf8" });
const read = (root, f) => readFileSync(join(root, f), "utf8");
const INIT = ["--name", "Demo", "--description", "A demo app.", "--owner", "@acme", "--check", "npm test", "--offline"];

test("init replaces every placeholder in CLAUDE.md, CODEOWNERS and ci.yml", () => {
  const root = spawned();
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(root, "CLAUDE.md"), "# Demo\n\nA demo app.\n\nRun: npm test\n");
  assert.equal(read(root, ".github/CODEOWNERS"), "/.github/ @acme\n/docs/adr/ @acme\n");
  assert.equal(read(root, ".github/workflows/ci.yml"), "run: npm test\n");
});

test("init leaves README.md alone (it only mentions the placeholder syntax)", () => {
  const root = spawned();
  run(root, ...INIT);
  assert.match(read(root, "README.md"), /\{\{PLACEHOLDERS\}\}/);
});

test("init is idempotent: a second run changes nothing and succeeds", () => {
  const root = spawned();
  run(root, ...INIT);
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(root, "CLAUDE.md"), "# Demo\n\nA demo app.\n\nRun: npm test\n");
});

test("init rejects invalid values, names every problem and changes nothing", () => {
  const root = spawned();
  const r = run(root, "--name", "Demo", "--description", "ok", "--owner", "@me", "--check", "npm test", "--offline");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--owner/);
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/, "must not half-apply");
  const r2 = run(root, "--name", "x\ny", "--description", "ok", "--owner", "notahandle", "--check", "npm test", "--offline");
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /--name/);
  assert.match(r2.stderr, /--owner/);
});

test("init fails with a clear message when a value is missing", () => {
  const root = spawned();
  const r = run(root, "--name", "Demo");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--description/);
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/, "must not half-apply");
});

test("init removes the template's own CI workflow from the spawned project", () => {
  const root = spawned();
  writeFileSync(join(root, ".github/workflows/template-ci.yml"), "name: Template CI\n");
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(existsSync(join(root, ".github/workflows/template-ci.yml")), false);
  assert.match(r.stdout, /removed .github\/workflows\/template-ci\.yml/);
});

test("init still succeeds when there is no template-ci.yml (re-run)", () => {
  const root = spawned();
  assert.equal(run(root, ...INIT).status, 0);
  assert.equal(run(root, ...INIT).status, 0);
});

test("init removes every template-only path listed in layers.json, files and directories", () => {
  const root = spawned();
  writeLayers(root, ["CHANGELOG.md", "docs/superpowers/**", "scripts/release.mjs"]);
  mkdirSync(join(root, "docs/superpowers/specs"), { recursive: true });
  mkdirSync(join(root, "docs/adr"), { recursive: true });
  mkdirSync(join(root, "scripts"), { recursive: true });
  writeFileSync(join(root, "CHANGELOG.md"), "# Changelog\n");
  writeFileSync(join(root, "docs/superpowers/specs/design.md"), "x");
  writeFileSync(join(root, "docs/adr/0001.md"), "keep");
  writeFileSync(join(root, "scripts/release.mjs"), "x");
  writeFileSync(join(root, "scripts/init.mjs"), "keep");
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  for (const gone of ["CHANGELOG.md", "docs/superpowers", "scripts/release.mjs"]) {
    assert.equal(existsSync(join(root, gone)), false, `${gone} should be removed`);
  }
  assert.equal(read(root, "docs/adr/0001.md"), "keep");
  assert.equal(read(root, "scripts/init.mjs"), "keep");
  assert.match(r.stdout, /removed CHANGELOG\.md/);
  assert.match(r.stdout, /removed docs\/superpowers\/\*\*/);
});

test("init refuses a template-only path that points outside the project and removes nothing", () => {
  const root = spawned();
  const outside = tempDir("init-outside-");
  writeFileSync(join(outside, "precious.txt"), "keep");
  writeLayers(root, [".github/workflows/template-ci.yml", `../${basename(outside)}/**`]);
  writeFileSync(join(root, ".github/workflows/template-ci.yml"), "x");
  const r = run(root, ...INIT);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /outside the project/);
  assert.equal(read(outside, "precious.txt"), "keep");
  assert.equal(existsSync(join(root, ".github/workflows/template-ci.yml")), true, "must not half-apply");
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/, "must not half-apply");
});

test("init warns and carries on when layers.json is missing", () => {
  const root = spawned();
  rmSync(join(root, "layers.json"));
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /layers\.json/);
  assert.equal(read(root, "CLAUDE.md"), "# Demo\n\nA demo app.\n\nRun: npm test\n");
});

test("init records the template version in boilerplate.lock, then removes template.json", () => {
  const root = spawned();
  writeLayers(root, ["template.json"]);
  writeFileSync(join(root, "template.json"), JSON.stringify({ version: "0.2.0", repo: "acme/tpl" }));
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(read(root, "boilerplate.lock")), { based_on: "0.2.0", repo: "acme/tpl" });
  assert.equal(existsSync(join(root, "template.json")), false);
  assert.match(r.stdout, /wrote boilerplate\.lock/);
});

test("init keeps an existing boilerplate.lock on a re-run", () => {
  const root = spawned();
  writeLayers(root, ["template.json"]);
  writeFileSync(join(root, "template.json"), JSON.stringify({ version: "0.2.0", repo: "acme/tpl" }));
  assert.equal(run(root, ...INIT).status, 0);
  writeFileSync(join(root, "boilerplate.lock"), JSON.stringify({ based_on: "0.5.0", repo: "acme/tpl" }));
  assert.equal(run(root, ...INIT).status, 0);
  assert.equal(JSON.parse(read(root, "boilerplate.lock")).based_on, "0.5.0");
});

test("init warns and carries on when template.json is missing", () => {
  const root = spawned();
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /template\.json/);
  assert.equal(existsSync(join(root, "boilerplate.lock")), false);
});

test("init refuses an invalid template.json and changes nothing", () => {
  const root = spawned();
  writeFileSync(join(root, "template.json"), JSON.stringify({ version: "latest", repo: "acme/tpl" }));
  const r = run(root, ...INIT);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /template\.json/);
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/, "must not half-apply");
});

// Guard against the real ci.yml silently ignoring --check (it used to hard-code `exit 1`).
// Only meaningful in the template itself; skipped once a project has been initialised.
const REAL_CI = fileURLToPath(new URL("../../.github/workflows/ci.yml", import.meta.url));
test("the shipped ci.yml runs the --check command", { skip: !readFileSync(REAL_CI, "utf8").includes("{{CHECK_COMMANDS}}") }, () => {
  const root = spawned();
  writeFileSync(join(root, ".github/workflows/ci.yml"), readFileSync(REAL_CI, "utf8"));
  assert.equal(run(root, ...INIT).status, 0);
  const ci = read(root, ".github/workflows/ci.yml");
  assert.match(ci, /run: \|\r?\n\s+npm test\r?\n/);
  assert.doesNotMatch(ci, /exit 1/);
});

test("init removes everything the real layers.json lists as template-only", () => {
  const real = JSON.parse(readFileSync(fileURLToPath(new URL("../../layers.json", import.meta.url)), "utf8"));
  const patterns = real.layers["template-only"].paths;
  for (const p of ["docs/template/**", "CONTRIBUTING.md", "SECURITY.md"]) {
    assert.ok(patterns.includes(p), `layers.json should list ${p} as template-only`);
  }
  const root = spawned();
  writeFileSync(join(root, "layers.json"), JSON.stringify(real));
  const made = patterns.map((p) => (p.endsWith("/**") ? `${p.slice(0, -3)}/x/y.md` : p));
  for (const f of made) {
    mkdirSync(join(root, f, ".."), { recursive: true });
    const body = f === "template.json" ? JSON.stringify({ version: "0.2.0", repo: "acme/tpl" }) : "template only\n";
    writeFileSync(join(root, f), body);
  }
  mkdirSync(join(root, "docs/adr"), { recursive: true });
  writeFileSync(join(root, "docs/adr/0001-x.md"), "project adr\n");
  mkdirSync(join(root, "scripts"), { recursive: true });
  writeFileSync(join(root, "scripts/init.mjs"), "// kept\n");
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  for (const f of made) assert.ok(!existsSync(join(root, f)), `${f} should be removed`);
  assert.ok(existsSync(join(root, "docs/adr/0001-x.md")));
  assert.ok(existsSync(join(root, "scripts/init.mjs")));
});

const LEAN_FIXTURE = fileURLToPath(new URL("./fixtures/context-report.md", import.meta.url));

test("init runs the lean step with --lean recommended", () => {
  const root = spawned();
  const home = tempDir("init-home-");
  const r = run(root, ...INIT, "--lean", "recommended", "--inventory", LEAN_FIXTURE, "--home", home);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(root, "CLAUDE.md"), "# Demo\n\nA demo app.\n\nRun: npm test\n", "init's own work is done first");
  assert.equal(JSON.parse(read(root, ".claude/settings.local.json")).skillOverrides.pptx, "off");
});

test("init's closing output recommends bmad-project-context after check.mjs", () => {
  const root = spawned();
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Next: node scripts\/check\.mjs\r?\nThen: run the bmad-project-context skill once/);
});

test("init without a TTY skips the lean step", () => {
  const root = spawned();
  const r = run(root, ...INIT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /lean: skipped/);
  assert.ok(!existsSync(join(root, ".claude/settings.local.json")));
});

test("init rejects an invalid --lean value and changes nothing", () => {
  const root = spawned();
  const r = run(root, ...INIT, "--lean", "maybe");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--lean/);
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/);
});

test("a failing lean step is a warning; init still exits 0", () => {
  const root = spawned();
  mkdirSync(join(root, ".claude"));
  writeFileSync(join(root, ".claude/settings.local.json"), "{ not json");
  const r = run(root, ...INIT, "--lean", "recommended", "--inventory", LEAN_FIXTURE, "--home", root);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /warning: the lean step failed/);
  assert.equal(read(root, "CLAUDE.md"), "# Demo\n\nA demo app.\n\nRun: npm test\n");
});

// The install step (install.mjs). `uv`, `pipx`, `npx` and `graphify` are stubs on a PATH
// that holds nothing else, so nothing is ever really installed.
const STUB = `
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
const [name, ...args] = process.argv.slice(2);
if (args[0] === "--version") process.exit(0);
appendFileSync(process.env.STUB_LOG, [name, ...args].join(" ") + "\\n");
if (name === "npx") {
  mkdirSync("_demo", { recursive: true });
  writeFileSync("_demo/bmad", "version: 1.0.0\\n");
}
// Like \`graphify install --project\`: a skill, plus edits to files the template owns.
if (name === "graphify") {
  mkdirSync(".claude/skills/graphify", { recursive: true });
  writeFileSync(".claude/skills/graphify/.graphify_version", "2.0.0\\n");
  appendFileSync("CLAUDE.md", "\\n## graphify\\n");
  writeFileSync(".claude/settings.json", '{"hooks":"graphify"}');
  writeFileSync(".claude/CLAUDE.md", "# graphify\\n");
}
// After the writes, so a failing install can leave edits behind.
if (process.env.STUB_FAIL === name) process.exit(1);
`;

function stubs(...names) {
  const dir = tempDir("init-stubs-");
  const script = join(dir, "stub.mjs");
  writeFileSync(script, STUB);
  for (const n of names) {
    if (process.platform === "win32") writeFileSync(join(dir, `${n}.cmd`), `@"${process.execPath}" "${script}" ${n} %*\r\n`);
    else writeFileSync(join(dir, n), `#!/bin/sh\nexec "${process.execPath}" "${script}" ${n} "$@"\n`, { mode: 0o755 });
  }
  return dir;
}

const COMPONENTS = {
  bmad: {
    version: "1.0.0",
    source: { type: "npm", package: "demo" },
    install: "npx demo-bmad@1.0.0 install -y",
    detect: { file: "_demo/bmad", pattern: "version: (\\S+)" },
  },
  graphify: {
    version: "2.0.0",
    source: { type: "pypi", package: "demo-graph" },
    install: "uv tool install demo-graph==2.0.0 && graphify install --project",
    installWithPipx: "pipx install demo-graph==2.0.0 && graphify install --project",
    restore: ["CLAUDE.md", ".claude/settings.json", ".claude/CLAUDE.md"],
    detect: { file: ".claude/skills/graphify/.graphify_version", pattern: "^(\\S+)" },
  },
};
const SETTINGS = '{"permissions":{}}\n';
const FILLED = "# Demo\n\nA demo app.\n\nRun: npm test\n";

function installable(components = COMPONENTS) {
  const root = spawned();
  writeFileSync(join(root, "vendor.json"), JSON.stringify({ schemaVersion: 1, components }));
  mkdirSync(join(root, ".claude"));
  writeFileSync(join(root, ".claude/settings.json"), SETTINGS);
  return root;
}

function install(root, tools, { args = ["--install", "recommended"], env: extra = {} } = {}) {
  const bin = stubs(...tools);
  const log = join(bin, "log");
  writeFileSync(log, "");
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== "PATH"));
  const r = spawnSync(process.execPath, [SCRIPT, "--root", root, ...INIT, ...args], {
    encoding: "utf8",
    env: { ...env, PATH: bin, STUB_LOG: log, ...extra },
  });
  const ran = readFileSync(log, "utf8").split("\n").filter(Boolean);
  return { ...r, ran };
}
const ALL = ["uv", "pipx", "npx", "graphify"];
const BMAD_RUN = "npx demo-bmad@1.0.0 install -y";
const UV_RUN = ["uv tool install demo-graph==2.0.0", "graphify install --project"];
const NEEDS_BMAD = /CI dev loop and review need BMAD/;
const COMMIT = /Commit the installed files/;

test("--install recommended runs each component's install command from vendor.json, then verify", () => {
  const root = installable();
  const r = install(root, ALL);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.ran, [BMAD_RUN, ...UV_RUN]);
  assert.match(r.stdout, /bmad 1\.0\.0: ok[\s\S]*graphify 2\.0\.0: ok/);
  assert.match(r.stdout, COMMIT);
  assert.doesNotMatch(r.stdout, NEEDS_BMAD);
});

test("a changed vendor.json changes the command that runs", () => {
  const root = installable({ bmad: { ...COMPONENTS.bmad, install: "npx demo-bmad@9.9.9 other" } });
  const r = install(root, ALL);
  assert.deepEqual(r.ran, ["npx demo-bmad@9.9.9 other"]);
});

test("without uv or pipx, both are skipped with the missing tool and the commands", () => {
  const root = installable();
  const r = install(root, ["npx", "graphify"]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.ran, []);
  assert.match(r.stdout, /bmad: skipped, missing uv\b/);
  assert.match(r.stdout, /graphify: skipped, missing uv or pipx/);
  assert.ok(r.stdout.includes(COMPONENTS.bmad.install), r.stdout);
  assert.ok(r.stdout.includes(COMPONENTS.graphify.install), r.stdout);
  assert.match(r.stdout, /then undo its changes to: CLAUDE\.md, \.claude\/settings\.json, \.claude\/CLAUDE\.md/);
  assert.match(r.stdout, NEEDS_BMAD);
});

test("with pipx but no uv, graphify is installed with pipx and BMAD is skipped", () => {
  const root = installable();
  const r = install(root, ["pipx", "npx", "graphify"]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.ran, ["pipx install demo-graph==2.0.0", "graphify install --project"]);
  assert.match(r.stdout, /bmad: skipped, missing uv\b/);
});

test("a failing install command is a warning; init still exits 0 and goes on", () => {
  const root = installable();
  const r = install(root, ALL, { env: { STUB_FAIL: "npx" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /warning: bmad: the install failed/);
  assert.ok(r.stderr.includes(BMAD_RUN), r.stderr);
  assert.deepEqual(r.ran, [BMAD_RUN, ...UV_RUN]);
});

test("the files in `restore` are put back as they were; the skill stays", () => {
  const root = installable();
  const r = install(root, ALL);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(root, "CLAUDE.md"), FILLED);
  assert.equal(read(root, ".claude/settings.json"), SETTINGS);
  assert.ok(!existsSync(join(root, ".claude/CLAUDE.md")));
  assert.ok(existsSync(join(root, ".claude/skills/graphify/.graphify_version")));
});

test("`restore` also applies when the install fails halfway", () => {
  const root = installable();
  const r = install(root, ALL, { env: { STUB_FAIL: "graphify" } });
  assert.match(r.stderr, /warning: graphify: the install failed/);
  assert.equal(read(root, "CLAUDE.md"), FILLED);
  assert.equal(read(root, ".claude/settings.json"), SETTINGS);
  assert.ok(!existsSync(join(root, ".claude/CLAUDE.md")));
});

test("a `restore` path outside the project is refused and that component is not installed", () => {
  const root = installable({ graphify: { ...COMPONENTS.graphify, restore: ["../outside.md"] } });
  const r = install(root, ALL);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.ran, []);
  assert.match(r.stderr, /outside the project/);
});

test("a component already at the pinned version is not installed again", () => {
  const root = installable();
  mkdirSync(join(root, "_demo"));
  writeFileSync(join(root, "_demo/bmad"), "version: 1.0.0\n");
  const r = install(root, ALL);
  assert.deepEqual(r.ran, UV_RUN);
  assert.match(r.stdout, /bmad: already installed/);
  assert.doesNotMatch(r.stdout, NEEDS_BMAD);
});

for (const [label, args] of [["--install off", ["--install", "off"]], ["no terminal and no flag", []]]) {
  test(`${label}: no install command runs; the commands are printed`, () => {
    const root = installable();
    const r = install(root, ALL, { args });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.ran, []);
    assert.ok(r.stdout.includes(COMPONENTS.bmad.install), r.stdout);
    assert.ok(r.stdout.includes(COMPONENTS.graphify.install), r.stdout);
    assert.match(r.stdout, NEEDS_BMAD);
    assert.match(r.stdout, COMMIT);
  });
}

test("install.mjs run on its own refuses an invalid --install value", () => {
  const script = fileURLToPath(new URL("../../scripts/install.mjs", import.meta.url));
  const r = spawnSync(process.execPath, [script, "--root", installable(), "--install", "maybe"], { encoding: "utf8" });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--install must be recommended or off/);
});

test("init rejects an invalid --install value and changes nothing", () => {
  const root = spawned();
  const r = run(root, ...INIT, "--install", "maybe");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--install must be recommended or off/);
  assert.match(read(root, "CLAUDE.md"), /\{\{PROJECT_NAME\}\}/);
});
