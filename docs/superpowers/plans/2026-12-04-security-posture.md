# Security Posture and Baseline Checks (#25) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record the template's security choices as ADRs 0012-0014 and close the cheap gaps, for any spawned GitHub project.

**Architecture:** Docs, `CLAUDE.md`, `CODEOWNERS`, `staleness.mjs` and their tests are committed by the agent on the branch. The hook, `reviewer.md`, `ci.yml` and the tests that need them go to the owner as one patch, applied on the same branch before the merge.

**Tech Stack:** Node 22+ (`node:test`, no dependencies), GitHub Actions, gitleaks 8.30.1.

**Spec:** `docs/superpowers/specs/2026-12-04-security-posture-design.md`, and issue #25 (`gh issue view 25 --repo siem684/agentic-boilerplate --json body,comments`).

## Global Constraints

- English everywhere. Small diffs. No real personal data.
- **Never edit `.claude/` or `.github/workflows/`** in the checkout or the worktree. Those changes exist only in the owner's patch (Task 6).
- Generic: any language, any GitHub plan, public or private, personal account or organization.
- Tests that assert on **seeded** files (`CLAUDE.md`, `CODEOWNERS`, `ci.yml`) or on `reviewer.md` wording go in `tests/agents.test.mjs` (template-only). `tests/agentic/` is synced, and existing projects keep their old seeded files.
- Self-check: `node --test "tests/**/*.test.mjs"` passes at every commit.
- gitleaks pin: version `8.30.1`, asset `gitleaks_8.30.1_linux_x64.tar.gz`, SHA-256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`.
- Plan facts (docs.github.com, read 2026-12-04): secret scanning and push protection are free on public repositories, paid on private ones; Dependabot alerts are free (private: read from the plan list, no explicit sentence); CodeQL on private repositories is paid; `CODEOWNERS` and protected branches on private repositories need Pro or Team.
- Commit own paths only (`git commit -o`), with the attribution line. No push, PR or issue edit without the owner's OK.

## Review Focus

- A secret already in an existing project's history: the new job fails on every run until the person knows about rotation and `.gitleaksignore`. Pinned in Task 5.
- An agent silences the scanner (`.gitleaksignore`, `.gitleaks.toml`, `gitleaks:allow`): the person expects to be asked. Pinned in Tasks 3 and 6.
- A wrong or tampered download: the job fails before anything is extracted or run. Pinned in Task 6.
- Empty hook input (not just invalid JSON): blocked. Pinned in Task 6.
- A project that removed the gitleaks job: `staleness.mjs` shows no gitleaks row and no error. Pinned in Task 4.

## Setup

- [ ] `git fetch origin`, then `git worktree add ../agentic-boilerplate-wt25 -b claude/issue-25-security-posture origin/master`.
- [ ] Move the spec and this plan from the main checkout into the worktree and commit them: `docs: design and plan for the security posture work (#25)`.
- [ ] Leave the owner's uncommitted `README.md` edit in the main checkout alone.

---

### Task 1: ADRs 0012-0014

**Files:**
- Create: `docs/agentic/adr/0012-security-posture.md`, `0013-actions-pinned-by-sha.md`, `0014-security-checks-and-dependencies.md`
- Modify: `docs/agentic/decisions.md`, `docs/agentic/register.md` (group "Built here, tested here only")
- Test: `tests/agentic/docs-agentic.test.mjs`

**Interfaces:** Produces the three file names above, linked by Tasks 2 and 5.

- [ ] **Step 1: Write the failing test** `ADRs 0012-0014 record the security posture and decisions.md has a row for each`:

```js
for (const f of ["0012-security-posture.md", "0013-actions-pinned-by-sha.md", "0014-security-checks-and-dependencies.md"]) {
  assert.ok(adrFiles().includes(f), f);
  assert.ok(read("docs/agentic/decisions.md").split("\n").some((l) => l.startsWith("|") && l.includes(`adr/${f}`)), `no row for ${f}`);
}
const posture = read("docs/agentic/adr/0012-security-posture.md");
for (const needle of [/ANTHROPIC_API_KEY/, /network/i, /human/i, /_bmad/, /uv run/, /additional_permissions/, /persist-credentials/]) assert.match(posture, needle);
assert.doesNotMatch(read("docs/agentic/decisions.md"), /^- \*\*GitHub Actions are pinned/m);
```

- [ ] **Step 2:** `node --test tests/agentic/docs-agentic.test.mjs` fails.
- [ ] **Step 3: Write the ADRs** in the format of ADR 0015 (Status, Context, Decision, Consequences, Alternatives).
  - 0012: contents per issue scope A and spec "What the issue got wrong" points 3-4. Say it was read from the action source at `acfe7992852970efb4fee683d63d628e3e52df67`, not observed in a run. Decision: `additional_permissions: contents: read`. Limits: server behaviour unverified; `id-token: write` could request another token. Rejected, each with a reason: sandboxed or self-hosted runner, network allowlist, keeping the key from the agent's shell, `persist-credentials: false` (no effect), `github_token: ${{ github.token }}` (its comments start no workflows, so the fix round stops).
  - 0013: pin by SHA with a version comment; `staleness.mjs` reports; alternatives: tags, major-version tags, each with a reason. Mention the gitleaks version and checksum pin.
  - 0014: spec "Records" bullet. Include the plan facts from Global Constraints with their docs.github.com URLs. Alternatives: settings only, `gitleaks-action` (license key for organizations), pre-commit hook.
  - Move the SHA entry out of "Choices without an ADR"; add three table rows with status "Built here, tested here only"; add a matching line in the register.
- [ ] **Step 4:** the test passes, then the full self-check.
- [ ] **Step 5: Commit** `docs: ADRs 0012-0014 for the security posture (#25)`.

### Task 2: security model, README and setup text

**Files:**
- Modify: `docs/agentic/security-model.md`, `README.md`
- Test: `tests/agentic/docs-agentic.test.mjs` (security model), `tests/docs.test.mjs` (README)

- [ ] **Step 1: Verify the Dependabot command.** Read the "enable vulnerability alerts" section of `https://docs.github.com/en/rest/repos/repos`. Use what it says; if it cannot be confirmed, give only the Settings page path.
- [ ] **Step 2: Failing tests.**

```js
// docs-agentic.test.mjs
const text = read("docs/agentic/security-model.md");
assert.match(text, /adr\/0012-security-posture\.md/);
assert.doesNotMatch(text, /contents: read` still keeps|with `contents: read` and no push it cannot/);
const gaps = text.split(/^## Known gaps$/m)[1].split(/^## /m)[0];
for (const line of gaps.split("\n").filter((l) => l.startsWith("- "))) assert.match(line, /Accepted risk|Gap/, line);
// docs.test.mjs
const readme = read("README.md");
for (const needle of [/secret scanning/i, /push protection/i, /Dependabot alerts/, /private/i, /gitleaks/]) assert.match(readme, needle);
```

- [ ] **Step 3: security-model.md.** Fix the "Independent review" row and the `uv run` bullet (the job's App token, not `.git/config`). Mark every Known gaps item `Accepted risk` (with the ADR link) or `Gap`. Link ADR 0012 from "Residual risk". `CODEOWNERS` row and the private-free bullet: it does not work there at all. Add controls rows for the gitleaks job (after the push; rotate what it finds) and the hook failing closed.
- [ ] **Step 4: README.** New spawn step "Turn on repository settings": a table of settings by public/private, where to click, and the verified command. Say gitleaks runs in CI on every plan, a found secret must be rotated, and the job needs a Linux x64 runner. Qualify the `CODEOWNERS` claim in "Guardrails" by plan.
- [ ] **Step 5:** tests and self-check pass. **Commit** `docs: security model and setup text by GitHub plan (#25)`.

### Task 3: CLAUDE.md security rules and CODEOWNERS

**Files:** Modify `CLAUDE.md`, `.github/CODEOWNERS`; Test `tests/agents.test.mjs`

- [ ] **Step 1: Failing tests.**

```js
const section = claudeMd.split(/^## Security rules$/m)[1]?.split(/^## /m)[0] ?? "";
for (const needle of [/secrets/i, /dependency/i, /uv run --with/, /npx/, /refused access/i, /malformed input/i, /gitleaksignore/, /approved libraries/i]) assert.match(section, needle);

const owned = codeowners.split(/\r?\n/).filter((l) => l.endsWith("{{OWNER}}")).map((l) => l.split(/\s+/)[0]);
for (const p of [
  "package.json", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb",
  "pyproject.toml", "requirements*.txt", "uv.lock", "poetry.lock", "Pipfile", "Pipfile.lock",
  "go.mod", "go.sum", "Cargo.toml", "Cargo.lock",
  "pom.xml", "*.gradle", "*.gradle.kts", "gradle.lockfile", "libs.versions.toml",
  "*.csproj", "*.fsproj", "*.vbproj", "packages.config", "packages.lock.json", "Directory.Packages.props",
  "Gemfile", "Gemfile.lock", "*.gemspec", "composer.json", "composer.lock",
  ".gitleaksignore", ".gitleaks.toml",
]) assert.ok(owned.includes(p), p);
```

- [ ] **Step 2:** they fail.
- [ ] **Step 3:** Add to `CLAUDE.md`, after "Hard rules":

```markdown
## Security rules
- No secrets in code, tests, logs or PR text. A pushed secret is compromised: say so, so a person can rotate it.
- Do not add a dependency without saying why in the PR. This includes packages fetched without a manifest change (`uv run --with <package>`, `npx <package>`).
- A change to input handling, authentication or authorization has negative tests: refused access and malformed input.
- Do not silence a security check (`.gitleaksignore`, `.gitleaks.toml`, `gitleaks:allow`) without saying why in the PR.
<!-- Project-specific: approved libraries and forbidden patterns. -->
```

Add the patterns to `CODEOWNERS` without a leading slash (they match in any folder), under a comment that this needs a plan with code owners.

- [ ] **Step 4:** tests, self-check and `node --test tests/agentic/validate.test.mjs tests/agentic/init.test.mjs` pass.
- [ ] **Step 5: Commit** `Add security rules and dependency owners (#25)`.

### Task 4: staleness reports the gitleaks pin

**Files:** Modify `scripts/staleness.mjs`, `scripts/commands.json` (only if its text lists what is checked); Test `tests/agentic/staleness.test.mjs`

**Interfaces:**
- Consumes: a workflow line `GITLEAKS_VERSION: "8.30.1"` (quotes and a leading `v` optional), written by Task 6.
- Produces: `async function checkTools(): Promise<Row[]>`, reported under the heading `Tools in workflows`, row name `gitleaks`, latest from `repos/gitleaks/gitleaks/releases/latest`.

- [ ] **Step 1: Failing tests.** Give `project()` an option `gitleaks` (default none) that appends `env:` / `GITLEAKS_VERSION: "<v>"` to `ci.yml`.
  - `an outdated gitleaks pin is reported`: pin `8.30.0`, route answers `v8.30.1`; status 1, stdout matches `/gitleaks\s+8\.30\.0 -> 8\.30\.1\s+OUTDATED/`.
  - `a current gitleaks pin is up to date`: pin `8.30.1`; matches `/gitleaks\s+8\.30\.1\s+up to date/`.
  - `without a pin there is no gitleaks row and no error`: stdout does not match `/Tools in workflows|gitleaks/`, and no request path contains `gitleaks`.
- [ ] **Step 2:** the first two fail.
- [ ] **Step 3:** implement; reuse `isBehind`, `latestRelease` and the row helpers. Update the header comment and the README "Checking for updates" sentence.
- [ ] **Step 4:** tests and self-check pass. **Commit** `staleness: report the pinned gitleaks version (#25)`.

### Task 5: changelog

**Files:** Modify `CHANGELOG.md`; Test `tests/docs.test.mjs`

- [ ] **Step 1: Failing test:** the `[Unreleased]` section matches `/gitleaks/`, `/\.gitleaksignore/`, `/rotate/i`, `/## Security rules/` and `/additional_permissions/`.
- [ ] **Step 2:** entry under "Agentic layer". The **Action required** line says: `sync.mjs` does not update `CLAUDE.md`, `.github/CODEOWNERS` or `ci.yml`; copy the `## Security rules` section, the owner patterns, the `secrets` job, `needs: [check, secrets]` and `additional_permissions` from the template; a secret already in history fails the job until it is rotated and its fingerprint is in `.gitleaksignore`; turn on the repository settings. Note the behaviour change: the hook now blocks unreadable input.
- [ ] **Step 3:** self-check. **Commit** `docs: changelog for the security work (#25)`.

### Task 6: the owner's patch

**Files:**
- Create: `.superpowers/issue-25/owner.patch` (in the main checkout)
- Patch content: `.claude/hooks/protect-paths.mjs`, `.claude/agents/reviewer.md`, `.github/workflows/ci.yml`, `tests/agentic/protect-paths.test.mjs`, `tests/agents.test.mjs`

Build and test the patch in a throwaway copy of the branch under the OS temp folder, outside the project, then `git diff > owner.patch`. The real protected files are never written. Tell the owner this is how it was built.

- [ ] **Step 1: Failing tests (in the copy).**
  - `protect-paths.test.mjs`: replace `malformed or empty hook input does not block`, because #25 changes that behaviour, with `unreadable hook input is blocked`: for `"not json"`, `""` and `"null"`, status `2` and stderr matches `/could not read/i`; `run("Edit", {})` is still allowed.
  - `agents.test.mjs`:

```js
assert.match(ciYml, /^  secrets:\n/m);
assert.match(ciYml, /needs: \[check, secrets\]/);
assert.match(ciYml, /GITLEAKS_VERSION: "8\.30\.1"/);
assert.match(ciYml, /GITLEAKS_SHA256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"/);
assert.ok(ciYml.indexOf("sha256sum -c") > 0 && ciYml.indexOf("sha256sum -c") < ciYml.indexOf("tar -xzf"), "verify before extracting");
assert.match(actionSteps(ciYml)[0], /additional_permissions: \|\r?\n\s+contents: read\b/);
assert.doesNotMatch(ciYml, /contents: read and no push keep/);
for (const needle of [/Security rules/, /AGENTS\.md/, /new dependenc/i, /gitleaks/]) assert.match(agent("reviewer"), needle);
```

  Match with `\r?\n` where the file may have CRLF. Also assert that the `secrets` job block has no `if:` line.
- [ ] **Step 2:** they fail in the copy.
- [ ] **Step 3: Hook.** In the `catch`, print `Blocked: could not read the hook input.` to stderr and `process.exit(2)`. A `null` payload must reach the same path.
- [ ] **Step 4: reviewer.md step 5** also checks the `## Security rules` section of `CLAUDE.md` or `AGENTS.md`, lists every new dependency (manifest, lockfile, `uv run --with`, `npx`), and flags added gitleaks ignores.
- [ ] **Step 5: ci.yml.** `review` gets `needs: [check, secrets]` and, on the action step, `additional_permissions: |` with `contents: read`. Rewrite the comment above `claude_args` to match ADR 0012. Add:

```yaml
  # Secret scan. A job of its own, so replacing the steps of `check` cannot drop it.
  # Linux x64 runner. It also runs in the template repository.
  secrets:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09 # v5
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: Scan the history for secrets
        env:
          GITLEAKS_VERSION: "8.30.1"
          GITLEAKS_SHA256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
        run: |
          set -euo pipefail
          archive="gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
          curl -sSfL -o "$RUNNER_TEMP/$archive" "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/$archive"
          echo "${GITLEAKS_SHA256}  $RUNNER_TEMP/$archive" | sha256sum -c -
          tar -xzf "$RUNNER_TEMP/$archive" -C "$RUNNER_TEMP" gitleaks
          "$RUNNER_TEMP/gitleaks" git --redact --verbose --log-opts=HEAD .
```

- [ ] **Step 6:** self-check in the copy passes; `git apply --check` of the patch passes in the worktree.

### Task 7: verify and hand over

- [ ] **Step 1: Scan this repository with gitleaks 8.30.1** (Windows build, downloaded into its own temp folder, checksum checked against the release's checksums file; ask the owner before downloading). Run `gitleaks git --redact --log-opts=HEAD` on the worktree. A finding that is a test fixture gets a `gitleaks:allow` comment or a `.gitleaksignore` line with a reason; a real one goes to the owner at once.
- [ ] **Step 2:** full self-check in the worktree and in the patched copy; quote both counts.
- [ ] **Step 3:** write `.superpowers/issue-25/pr-body.md` (`Closes #25`, what and why, tests, behaviour changes, the owner's patch command, what is unverified: the App token limit and the `secrets` job on a runner) and an updated issue text. Show the owner. Push, PR and issue edit only after their OK.
