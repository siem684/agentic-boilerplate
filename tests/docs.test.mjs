// Template-only (see layers.json): checks documents that only exist in the template repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { owns } from "../scripts/layers.mjs";
import { markdownFiles, relativeLinks } from "./agentic/helpers/doc-links.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { layers } = JSON.parse(readFileSync(`${root}layers.json`, "utf8"));
const read = (file) => readFileSync(`${root}${file}`, "utf8");
const resolved = (file) => relativeLinks(read(file)).map((l) => posix.normalize(posix.join(dirname(file), l)));

const checked = () =>
  [
    "README.md",
    "CHANGELOG.md",
    ...["CONTRIBUTING.md", "SECURITY.md"].filter((f) => existsSync(`${root}${f}`)),
    ...(existsSync(`${root}docs/template`) ? markdownFiles(root, "docs/template") : []),
  ];

test("every relative link in the README, changelog and template docs resolves", () => {
  for (const file of checked()) {
    for (const target of resolved(file)) {
      assert.ok(existsSync(`${root}${target}`), `${file}: ${target} does not resolve`);
    }
  }
});

test("README.md links no template-only path (init.mjs deletes those in a spawned project)", () => {
  for (const target of resolved("README.md")) {
    for (const probe of [target, `${target}/x`]) {
      assert.ok(!owns(layers["template-only"], probe), `README.md links ${target}, which init.mjs deletes`);
    }
  }
});

test("CONTRIBUTING.md, SECURITY.md and the fork guide exist and say what they must", () => {
  for (const f of ["CONTRIBUTING.md", "SECURITY.md", "docs/template/fork-guide.md"]) {
    assert.ok(existsSync(`${root}${f}`), `${f} is missing`);
  }
  const contributing = read("CONTRIBUTING.md");
  for (const needle of ['node --test "tests/**/*.test.mjs"', "fork", "own key"]) {
    assert.ok(contributing.includes(needle), `CONTRIBUTING.md does not mention ${needle}`);
  }
  const guide = resolved("docs/template/fork-guide.md");
  for (const adr of readdirSync(`${root}docs/template/adr`).filter((f) => f.endsWith(".md"))) {
    assert.ok(guide.includes(`docs/template/adr/${adr}`), `fork-guide.md does not link ${adr}`);
  }
  const security = read("SECURITY.md");
  assert.ok(security.includes("private vulnerability reporting"));
  assert.ok(resolved("SECURITY.md").includes("docs/agentic/security-model.md"));
});

test("no document names the original project", () => {
  const files = [
    ...markdownFiles(root, "docs"),
    ...["README.md", "CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md", "CLAUDE.md"],
  ];
  assert.ok(files.length > 10);
  for (const f of files) assert.doesNotMatch(read(f), /nissimo/i, `${f} names the original project`);
});

test("the template is MIT licensed, and init.mjs does not hand the licence to a spawned project", () => {
  assert.ok(existsSync(`${root}LICENSE`), "LICENSE is missing");
  const text = read("LICENSE");
  assert.match(text, /^MIT License\r?\n/, "LICENSE is not the MIT text");
  assert.match(text, /^Copyright \(c\) 2026 \S.+$/m, "LICENSE names no copyright holder");
  assert.ok(owns(layers["template-only"], "LICENSE"), "LICENSE is not in the template-only layer");
});

test("no synced document is still marked 'to confirm' (the owner confirmed the register before going public)", () => {
  for (const f of markdownFiles(root, "docs/agentic")) {
    assert.doesNotMatch(read(f), /to confirm/i, `${f} still has an item marked to confirm`);
  }
});

// ADR 0015: `_bmad/` and `_bmad-output/` are no longer protected, so no document lists them with `.claude/`.
test("no document still lists BMAD's folders as protected paths", () => {
  for (const f of [
    "CLAUDE.md",
    "README.md",
    "CONTRIBUTING.md",
    "docs/agentic/architecture.md",
    "docs/agentic/decisions.md",
    "docs/agentic/security-model.md",
  ]) {
    assert.doesNotMatch(read(f), /`_bmad-output\/`,? (?:and |or )?`\.claude\/`/, f);
  }
});

test("README.md lists BMAD v7's prerequisites", () => {
  const text = read("README.md");
  assert.match(text, /Node 22\+/);
  assert.match(text, /`uv`.*Python 3\.11\+/);
  assert.match(text, /--copy/);
  assert.match(text, /`gh` 2\.94\+/);
});

test("README.md links the synced docs index", () => {
  const links = resolved("README.md");
  for (const f of ["docs/agentic/README.md", "docs/agentic/security-model.md", "docs/agentic/register.md"]) {
    assert.ok(links.includes(f), `README.md does not link ${f}`);
  }
});

test("README.md says which repository settings to turn on, and what gitleaks covers", () => {
  const text = read("README.md");
  for (const needle of [/secret scanning/i, /push protection/i, /Dependabot alerts/, /private/i, /gitleaks/]) assert.match(text, needle);
});

test("the changelog tells existing projects what to copy for the security work (#25)", () => {
  const unreleased = read("CHANGELOG.md").split("## [Unreleased]")[1].split("## [0.3.0]")[0];
  for (const needle of [/gitleaks/, /\.gitleaksignore/, /rotate/i, /## Security rules/, /additional_permissions/]) assert.match(unreleased, needle);
});

test("the Action required line covers a customised hook, the stopped review and where the settings are (#25)", () => {
  const unreleased = read("CHANGELOG.md").split("## [Unreleased]")[1].split("## [0.3.0]")[0];
  const action = unreleased.split("\n").find((l) => l.startsWith("**Action required:**"));
  for (const needle of [/protect-paths\.mjs` as a conflict/, /exit 2/, /review job does not run/, /template's \[README\]\(README\.md\)/]) assert.match(action, needle);
});
