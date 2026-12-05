import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { actionSteps } from "./agentic/helpers/workflow-steps.mjs";

const AGENTS_DIR = new URL("../.claude/agents/", import.meta.url);
const agent = (name) => readFileSync(new URL(`${name}.md`, AGENTS_DIR), "utf8");
const claudeMd = readFileSync(fileURLToPath(new URL("../CLAUDE.md", import.meta.url)), "utf8");
const headings = [...claudeMd.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((m) => m[1].toLowerCase());

test("every 'X section of CLAUDE.md' an agent mentions exists as a heading", () => {
  for (const file of readdirSync(fileURLToPath(AGENTS_DIR)).filter((f) => f.endsWith(".md"))) {
    const text = agent(file.replace(/\.md$/, ""));
    for (const [, name] of text.matchAll(/the ([\w ]+?) section of CLAUDE\.md/gi)) {
      assert.ok(headings.includes(name.toLowerCase()), `${file} refers to a missing CLAUDE.md section: ${name}`);
    }
  }
});

// #30: bmad-build-auto replaces triage, qa-tester and fixer; claude-dev is a thin wrapper around it.
test("the agent set is claude-dev and reviewer", () => {
  const names = readdirSync(fileURLToPath(AGENTS_DIR)).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")).sort();
  assert.deepEqual(names, ["claude-dev", "reviewer"]);
});

test("claude-dev runs bmad-build-auto on the ticket when the tree has it, else on the issue text", () => {
  const text = agent("claude-dev");
  assert.match(text, /bmad-build-auto/);
  assert.match(text, /tickets\.py.*find/);
  assert.match(text, /`ticket <nr>`/);
  for (const label of ["backlog", "in-progress", "review"]) assert.match(text, new RegExp(`\`${label}\``), label);
  assert.match(text, /tree was missing/i, "the PR says the ticket tree was missing");
  assert.doesNotMatch(text, /\b(triage|qa-tester|fixer)\b/, "the replaced subagents are gone");
});

test("claude-dev opens the PR on built, comments on blocked, and fixes a review on the same branch", () => {
  const text = agent("claude-dev");
  assert.match(text, /`built`/);
  assert.match(text, /Closes #<nr>/);
  assert.match(text, /`blocked`/);
  assert.match(text, /## Auto Run Result/);
  assert.match(text, /<!-- claude-review -->/);
  assert.match(text, /handoff block/i);
  assert.match(text, /no new PR/i);
});

test("CLAUDE.md no longer requires a failing test before the code", () => {
  assert.doesNotMatch(claudeMd, /failing test/i);
  assert.match(claudeMd, /every acceptance criterion has a passing test/i);
  assert.match(claudeMd, /unclear/i, "unclear intent halts the run");
});

test("claude-dev does not hard-code the base branch of the PR", () => {
  const text = agent("claude-dev");
  assert.match(text, /gh pr create/);
  assert.doesNotMatch(text, /base\s+`(master|main)`/i);
  assert.doesNotMatch(text, /--base\b(?!`)/, "an explicit --base would override the default branch");
});

test("CLAUDE.md points at the manual staleness check and does not promise an issue nothing creates", () => {
  assert.match(claudeMd, /scripts\/staleness\.mjs/);
  assert.doesNotMatch(claudeMd, /staleness report issue/i);
});

test("claude-dev tells the agent that gh targets the default branch", () => {
  assert.match(agent("claude-dev"), /default branch/i);
});

// ---- the reviewer agent is the one review standard, for people and for CI -------------------

const ciYml = readFileSync(fileURLToPath(new URL("../.github/workflows/ci.yml", import.meta.url)), "utf8");
const MARKER = "<!-- claude-review -->";

test("the CI review job runs the reviewer agent and keeps the model override", () => {
  assert.match(ciYml, /--agent reviewer\b/);
  assert.match(ciYml, /--model \$\{\{ vars\.REVIEW_MODEL \|\| 'claude-sonnet-5-5' \}\}/);
});

test("the review standard is written once, in reviewer.md, not again in ci.yml", () => {
  const reviewer = agent("reviewer");
  for (const needle of [MARKER, "PREVIOUS_REVIEWS", "@claude please fix the blocking findings above", "## Findings", "## Handoff"]) {
    assert.ok(reviewer.includes(needle), `reviewer.md must contain: ${needle}`);
  }
  assert.doesNotMatch(reviewer, /Reply with JSON only/);
  // ci.yml still counts earlier reviews by the marker, so both files must agree on it.
  assert.ok(ciYml.includes(MARKER), "ci.yml counts earlier reviews by the marker");
  assert.doesNotMatch(ciYml, /independent code reviewer/i, "the review rules must not be repeated in the workflow prompt");
  assert.doesNotMatch(ciYml, /"Blocking" and "Suggestions"/);
});

// #31: the review runs bmad-code-review, which writes its own files; the reviewer edits no project files.
test("reviewer.md limits Write and Edit to the review's own files and no longer calls itself read-only", () => {
  const text = agent("reviewer");
  const description = text.match(/^description:\s*(.+)$/m)[1];
  assert.doesNotMatch(text, /You never edit files/);
  assert.doesNotMatch(description, /read-only/i);
  assert.match(text, /edit no project files/i);
  assert.match(text, /Write and Edit only for the review's own files/i);
  assert.match(text, /`_bmad-output\/`/);
  assert.match(text, /temp files/i);
});

test("reviewer.md runs bmad-code-review non-interactively with a handoff, and keeps the test rule without test-first", () => {
  const text = agent("reviewer");
  assert.match(text, /bmad-code-review/);
  assert.match(text, /interactive=false/);
  assert.match(text, /fixes=handoff/);
  assert.match(text, /plan file/i);
  assert.doesNotMatch(text, /bmad-review-adversarial-general|bmad-review-edge-case-hunter/, "v6 skill names are gone");
  assert.doesNotMatch(text, /written before the code/i);
  assert.match(text, /A criterion without a test is a finding/);
  for (const kind of ["decision-needed", "patch", "defer"]) assert.match(text, new RegExp(`\`${kind}\``), kind);
});

test("reviewer.md says in its frontmatter that --model overrides its model", () => {
  const frontmatter = agent("reviewer").match(/^---\r?\n([\s\S]*?)\r?\n---/)[1];
  assert.match(frontmatter, /^model: claude-opus-5-5$/m);
  assert.match(frontmatter, /^#.*--model.*overrid/im);
});

// #25: the security rules are seeded in CLAUDE.md, and the owner reviews dependency files.
test("CLAUDE.md has a Security rules section with the defaults", () => {
  const section = claudeMd.split(/^## Security rules$/m)[1]?.split(/^## /m)[0] ?? "";
  for (const needle of [/secrets/i, /dependency/i, /uv run --with/, /npx/, /refused access/i, /malformed input/i, /gitleaksignore/, /approved libraries/i]) {
    assert.match(section, needle);
  }
});

test("CODEOWNERS names the owner for dependency manifests, lockfiles and the gitleaks files", () => {
  const codeowners = readFileSync(new URL("../.github/CODEOWNERS", import.meta.url), "utf8");
  const owned = codeowners.split("\n").map((l) => l.trim()).filter((l) => l.endsWith("{{OWNER}}")).map((l) => l.split(/ +/)[0]);
  for (const p of [
    "package.json", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb",
    "pyproject.toml", "requirements*.txt", "uv.lock", "poetry.lock", "Pipfile", "Pipfile.lock",
    "go.mod", "go.sum", "Cargo.toml", "Cargo.lock",
    "pom.xml", "*.gradle", "*.gradle.kts", "gradle.lockfile", "libs.versions.toml",
    "*.csproj", "*.fsproj", "*.vbproj", "packages.config", "packages.lock.json", "Directory.Packages.props",
    "Gemfile", "Gemfile.lock", "*.gemspec", "composer.json", "composer.lock",
    ".gitleaksignore", ".gitleaks.toml",
  ]) assert.ok(owned.includes(p), p);
});

// #25: the secret scan is a job of its own, pinned, checked before unpacking, and the review waits for it.
test("ci.yml scans for secrets with a pinned and verified gitleaks, and the review needs it", () => {
  const job = ciYml.split(/^  secrets:\r?\n/m)[1]?.split(/^  [\w-]+:/m)[0] ?? "";
  assert.ok(job, "no secrets job");
  assert.doesNotMatch(job, /^ +if:/m, "it also runs in the template repository");
  assert.match(job, /fetch-depth: 0/);
  assert.match(job, /GITLEAKS_VERSION: "8\.30\.1"/);
  assert.match(job, /GITLEAKS_SHA256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"/);
  assert.match(job, /set -euo pipefail/);
  const check = job.indexOf("sha256sum -c");
  assert.ok(check > 0 && check < job.indexOf("tar -xzf"), "verify before extracting");
  assert.match(job, /gitleaks" git --redact/);
  assert.match(ciYml, /needs: \[check, secrets\]/);
});

test("the review step asks for no write access to contents", () => {
  assert.match(actionSteps(ciYml)[0], /additional_permissions: \|\r?\n\s+contents: read\b/);
  assert.doesNotMatch(ciYml, /contents: read and no push keep/);
});

test("reviewer.md checks the security rules, lists new dependencies and flags gitleaks ignores", () => {
  for (const needle of [/Security rules/, /AGENTS\.md/, /new dependenc/i, /gitleaks/]) assert.match(agent("reviewer"), needle);
});
