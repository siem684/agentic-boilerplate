# BMAD v7 reassessment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Write the BMAD v7 reassessment for issue #24: a replace, integrate or keep verdict for each template part and guardrail, the list of v6 references, the pin recommendation, notes for #23 and #10, and drafts of the follow-up issues.

**Architecture:** One Markdown document, built section by section from reading the installed v7 skills (`.agents/skills/*`, `_bmad/config.toml`, `skills-lock.json`) next to the template files. This is research, not code: each task's "test" is a check that the section answers what the issue asks, with a file reference for every claim about v7 or the template.

**Tech Stack:** Markdown. The `node --test` suite must stay green (no code changes are expected).

**Spec:** `docs/superpowers/specs/2026-11-29-bmad-v7-reassessment-design.md`, and issue #24 (`gh issue view 24 --repo siem684/agentic-boilerplate`).

## Global Constraints

- Output file: `docs/superpowers/specs/2026-11-29-bmad-v7-reassessment.md` (template-only through `docs/superpowers/**`).
- Verdict rule: where BMAD and the template overlap, BMAD wins. **Replace**: BMAD covers the part, so ours goes. **Integrate**: BMAD does the work and our wrapper stays (CI workflows, budget caps, loop limits, context trimming with `trim-skills`, telemetry and cost reporting, "a human merges"). **Keep**: only for what BMAD does not provide. Where BMAD needs to get past a guardrail, the guardrail changes.
- Read only: no trial runs, no API spend, no code, config or workflow changes, nothing under `_bmad/`, `_bmad-output/`, `.claude/` or `.github/workflows/`.
- Nothing is posted to GitHub. Follow-up issues are drafts in the document until the owner approves them.
- Every claim about v7 cites the file it came from (for example `.agents/skills/bmad-build/step-01-clarify-and-route.md:95`); every claim about the template cites the template file.
- English, plain language, short sentences.
- Commits: commit only this plan's paths with `git commit -m "<msg>" -- <paths>`. The owner has an unrelated staged `README.md`; never include it.
- Commit message trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- A verdict that contradicts the rule (keeping our version where BMAD covers the same job): every "keep" must name what BMAD lacks.
- A v7 claim taken from the changelog or memory instead of an installed file: no citation means the claim is not verified.
- A guardrail that blocks a v7 skill chosen as "replace" or "integrate" (the known case is `_bmad-output/` blocking `bmad-build`): each such verdict states which guardrail must change.
- A wrapper piece lost in an "integrate" verdict: CI workflow, budget cap, loop limits, `trim-skills`, telemetry and "a human merges" must each be accounted for.
- A v6 reference missed in the list: Task 1's grep is the source of truth; re-run it in Task 8.

---

### Task 1: Skeleton, verdict rule and the list of v6 references

**Files:**
- Create: `docs/superpowers/specs/2026-11-29-bmad-v7-reassessment.md`

**Interfaces:**
- Produces: the document with headings `## Verdict rule`, `## Template parts`, `## Guardrails`, `## v6 references`, `## BMAD pin and prerequisites`, `## Notes for #23 and #10`, `## Follow-up issues`. Later tasks fill these in.

- [ ] **Step 1:** Create the file with the headings above, a short intro (issue, date, read-only method) and the verdict rule copied from Global Constraints, plus the three owner decisions from the design doc.
- [ ] **Step 2:** List every v6 reference. Run:
  `grep -rnE "_bmad[^ \"'\`)]*|bmad-[a-z0-9-]+|epics\.md|sprint-status|stories\.yaml|6\.12" .claude .github scripts tests docs CLAUDE.md README.md layers.json vendor.json template.json | grep -v "docs/superpowers/plans"`
  Group by file in a table: file, what it names, v7 equivalent (path, skill or "unchanged"). Known changes: `bmad-review-adversarial-general` and `bmad-review-edge-case-hunter` become `bmad-review` lenses; `_bmad/_config/manifest.yaml` is gone (find v7's version record: check `skills-lock.json`, `_bmad/config.toml`, `.agents/skills/bmad/scripts/`); skills live in `.agents/skills/`, linked from `.claude/skills/`. Exclude the historical design specs from "must change" but list them as "history, leave as is".
- [ ] **Step 3: Verify:** every file from the grep appears in the table. Run `node --test "tests/**/*.test.mjs"`, expect all pass.
- [ ] **Step 4: Commit:** `git add <doc> && git commit -m "docs: BMAD v7 reassessment skeleton and v6 references (#24)" -- <doc>`

### Task 2: Dev loop (`claude-dev`, `triage`, `qa-tester`, `fixer`, `claude.yml`)

**Files:**
- Modify: the reassessment doc, `## Template parts`
- Read: `.agents/skills/bmad-agent-dev/**`, `bmad-build/**`, `bmad-build-auto/**` (especially `help/unattended-builds.md`), `bmad-qa-generate-e2e-tests/**`, `bmad-retrospective/SKILL.md`; `.claude/agents/{claude-dev,triage,qa-tester,fixer}.md`, `.github/workflows/claude.yml`, `docs/agentic/adr/0003-budget-cap-and-loop-limits.md`

- [ ] **Step 1:** Write the row: what v7 provides (routing, plan file, implement, review, `built` vs `done`, checkpoints, risk scores, unattended runs), what we have, conflicts, verdict, reason. Must cover: where `bmad-build`/`bmad-build-auto` write (`{initiative_folder}`, `config.output_folder` = `_bmad-output`) against our deny rules and hook; how `bmad-build-auto` reports status and whether it can run in `claude.yml` headless; whether triage (acceptance criteria from an issue) is covered by `bmad-build` step 1 or `bmad-agent-po`; which wrapper pieces stay.
- [ ] **Step 2: Verify:** the row cites a v7 file for each claim and names every guardrail the verdict needs changed.
- [ ] **Step 3: Commit:** `docs: reassess the dev loop against BMAD v7 (#24)`

### Task 3: Review (`reviewer`, CI `review` job)

**Files:**
- Modify: the reassessment doc, `## Template parts`
- Read: `.agents/skills/bmad-code-review/**` (CI mode `workflow.interactive = false`, finding verification, severity triage), `bmad-review/**` (lenses); `.claude/agents/reviewer.md`, `.github/workflows/ci.yml`

- [ ] **Step 1:** Write the row as in Task 2. Must cover: how CI mode is switched on and where its output goes (PR comment? file?), whether it fits the review job's budget cap and the one-round fix rule from `CLAUDE.md`, and what the `reviewer` agent becomes (gone, or a thin wrapper that calls `bmad-code-review`).
- [ ] **Step 2: Verify** as in Task 2.
- [ ] **Step 3: Commit:** `docs: reassess review against BMAD v7 (#24)`

### Task 4: Ticket tree and issue publishing

**Files:**
- Modify: the reassessment doc, `## Template parts`
- Read: `.agents/skills/bmad-agent-po/**` (especially `config/github-ticketing.toml`); `CLAUDE.md` workflow, `.github/ISSUE_TEMPLATE/*`, the #23 draft design in worktree `../agentic-boilerplate-issue-23` (read only)

- [ ] **Step 1:** Write the row. Must cover: where the ticket tree lives, how publishing to GitHub Issues works (sub-issues, blocked-by links, which token and permissions), whether the issue-driven flow (`@claude` on an issue) still fits a tree-first flow, and the overlap with #23's planned `spec-to-issues`.
- [ ] **Step 2: Verify** as in Task 2.
- [ ] **Step 3: Commit:** `docs: reassess tickets and issue publishing against BMAD v7 (#24)`

### Task 5: Model tiers (`core.models`) and the #10 router

**Files:**
- Modify: the reassessment doc, `## Template parts`
- Read: `.agents/skills/bmad/references/setup.md`, `.agents/skills/bmad/scripts/config_utils.py` and `detect_env.py` (search `models`, `router`), every skill that reads a model tier (`grep -rn "models\.\|model tier\|quick\|deep" .agents/skills --include=*.md`); `docs/agentic/adr/0002-model-allocation.md`, `.superpowers/router-spike/HANDOFF.md`

- [ ] **Step 1:** Write the row. Must cover: how tiers are set (install answer, `_bmad/custom/config.toml`), per-harness overrides, which skills actually use a tier, what `router` does in v7 (the memory says no installed skill uses it: verify), and how this maps onto `DEV_MODEL` and ADR 0002.
- [ ] **Step 2: Verify** as in Task 2.
- [ ] **Step 3: Commit:** `docs: reassess model tiers against BMAD v7 (#24)`

### Task 6: Install and sync, project context, eval and cost, done vs merge

**Files:**
- Modify: the reassessment doc, `## Template parts`
- Read: `.agents/skills/bmad/**` (headless install flags, `setup`, `migrate`), `bmad-project-context/**`, `bmad-eval/SKILL.md` (token and tool accounting); `scripts/{init,vendor,sync,staleness}.mjs`, `docs/agentic/vendoring.md`, `CLAUDE.md`, `scripts/{telemetry,report}.mjs`

- [ ] **Step 1:** Write four rows: install (`init`/`vendor`/`sync` vs headless install, `setup`, `migrate`; include the owner decision that `vendor.json` must detect v6 and v7), project context (seeded `CLAUDE.md` vs the `AGENTS.md` block and pitfalls; does v7 write `AGENTS.md` and does Claude Code read it), eval and cost (`bmad-eval` measures skills offline; our telemetry measures CI runs: say whether they overlap at all), and done vs merge (matches: confirm with the v7 status list `draft … built, done`).
- [ ] **Step 2: Verify** as in Task 2.
- [ ] **Step 3: Commit:** `docs: reassess install, context, eval and done against BMAD v7 (#24)`

### Task 7: Guardrails, pin and prerequisites

**Files:**
- Modify: the reassessment doc, `## Guardrails` and `## BMAD pin and prerequisites`
- Read: `.claude/hooks/protect-paths.mjs`, `.claude/settings.json`, `.github/CODEOWNERS`, `layers.json`, `scripts/trim-skills.mjs`, `scripts/lean*.mjs`, `docs/agentic/adr/0004-protected-paths.md`, `0006-knowledge-graph.md`, `0011-lean-per-project-settings.md`, `vendor.json`

- [ ] **Step 1:** One row per guardrail: protect-paths hook, settings deny rules, CODEOWNERS, file layers (`vendored` must add `.agents/skills/**` and `skills-lock.json`), budget caps and loop limits, `trim-skills` (owner decision: keep BMAD skills, log that BMAD is installed), telemetry, lean settings (do v7's skills under `.claude/skills/` show up in the lean catalog?), staleness, graphify. Each with the v7 effect, the conflict and the verdict. Record `.agents/` unprotected as accepted by the owner.
- [ ] **Step 2:** Pin recommendation: 6.12.0 or 7.x, with reasons (what v6 lacks that the replace verdicts need; v7 stability one day after release; migration with `bmad migrate method`). Prerequisites: Node 22+ (check what `init.mjs` and CI use today) and `uv` with Python 3.11+ (graphify already suggests `uv`): say what spawned projects and CI need.
- [ ] **Step 3: Verify** as in Task 2.
- [ ] **Step 4: Commit:** `docs: guardrails and BMAD pin for v7 (#24)`

### Task 8: Notes for #23 and #10, follow-up drafts, final check

**Files:**
- Modify: the reassessment doc, `## Notes for #23 and #10` and `## Follow-up issues`

- [ ] **Step 1:** Notes for #23 (what the ticket tree and `bmad-agent-po` take over, what is left of the swappable spec system) and #10 (what `core.models` takes over, whether spike 4 Task 5 still makes sense).
- [ ] **Step 2:** One draft per replace or integrate verdict, plus the three owner findings (`trim-skills` log line, `vendor.json` v6/v7 detection, `.agents/` decision recorded in ADR 0004) and the v6-reference update. Each draft: title, what, why, acceptance criteria, files. Group small ones where they change the same files.
- [ ] **Step 3: Verify:** re-run Task 1's grep and confirm the table is complete; check each issue acceptance criterion from #24 against the document; check every relative link resolves; run `node --test "tests/**/*.test.mjs"`, expect all pass.
- [ ] **Step 4: Commit:** `docs: follow-up drafts and notes for #23 and #10 (#24)`
