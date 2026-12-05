# {{PROJECT_NAME}}

{{PROJECT_DESCRIPTION}}

<!-- Seeded from agentic-boilerplate. After spawning, this file belongs to the project: edit freely. -->

## Language
Code, comments, commits, PR text and docs are in English.

## Hard rules
- Keep diffs small and focused on the issue.
- Do not edit `.claude/` or `.github/workflows/`. These are protected paths; only a human changes them. BMAD's `_bmad/` and `_bmad-output/` are not protected: BMAD's skills write them.
- No real personal data in code, tests, fixtures or PR text.
- Never commit secrets. Keys live in repository secrets, not in files.
- Architecture decisions are recorded in `docs/adr/`. The template's own decisions (agent setup, guardrails) are in `docs/agentic/adr/`; "ADR 000x" in agent and workflow files refers to those.
- Merging is a human decision. Never merge your own PR.

<!-- Project-specific rules go here: stack, browser/device targets, accessibility level, scope limits. -->

## Security rules
- No secrets in code, tests, logs or PR text. A pushed secret is compromised: say so, so a person can rotate it.
- Do not add a dependency without saying why in the PR. This includes packages fetched without a manifest change (`uv run --with <package>`, `npx <package>`).
- A change to input handling, authentication or authorization has negative tests: refused access and malformed input.
- Do not silence a security check (`.gitleaksignore`, `.gitleaks.toml`, `gitleaks:allow`) without saying why in the PR.
<!-- Project-specific: approved libraries and forbidden patterns. -->

## Workflow per issue
1. **Read the issue.** In CI, `claude-dev` runs BMAD's `bmad-build-auto` on it: on the ticket when the issue was published from the ticket tree, otherwise on the issue text. Its plan states the acceptance criteria. If the intent is unclear, the run halts and comments why on the issue instead of guessing; clarify the issue and mention `@claude` again.
2. **Every acceptance criterion has a passing test.** A test proves each criterion; never edit a test to make the code pass.
3. **Implement the minimal change.**
4. **Self-check.** Everything must be green before opening a PR, so the plan's verification runs these commands: {{CHECK_COMMANDS}}
5. **Open a PR** from a branch `claude/issue-<nr>-...` with `Closes #<nr>`. Describe what and why, which tests were added, and any intentional behaviour change.
6. **Independent review.** The CI `review` job posts a review. Blocking points get one automated fix round, on the same branch; after that a person decides.
7. **A human merges.**

## Tests
The self-check commands are in step 4 above. New tests go next to the existing ones.
<!-- Project-specific: the test directory, file naming, and how to run a single test. -->

## Knowledge graph
When the user types `/graphify`, invoke the Skill tool with `skill: "graphify"` before doing anything else. If `graphify-out/` exists, treat questions about the codebase's architecture or file relationships as a graphify query first.

## Staying current
Nothing checks for updates on a schedule. When asked whether the template or a dependency is stale, run `node scripts/staleness.mjs` and report its output, but never upgrade anything yourself. Upgrades are run by a human with `vendor.mjs` and `sync.mjs`.
