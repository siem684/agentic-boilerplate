# BMAD v7 reassessment (issue #24)

Date: 2026-11-29. Design: [2026-11-29-bmad-v7-reassessment-design.md](2026-11-29-bmad-v7-reassessment-design.md).

The template was built against BMAD v6.12. BMAD v7.0.0 (tag `v7.0.0`, released 2026-11-29) is a rebuild on the Agent Skills format and covers much of what the template built itself. This document decides, part by part, whether the template replaces its own version with BMAD, integrates BMAD into it, or keeps it.

**Method.** Read only. Each claim about v7 cites a file of the local v7.0.0 install: skills under `.agents/skills/` (linked from `.claude/skills/`), `_bmad/config.toml` and `skills-lock.json`. These are kept out of git by `.git/info/exclude`. Two outside sources were also read: the v7.0.0 release notes (GitHub release `v7.0.0`, cited as *release notes*) and the README of `bmad-code-org/bmad-installer` (cited as *installer README*). No skill was run and no API calls were made.

## Verdict rule

The owner decided that where BMAD and the template overlap, BMAD wins. BMAD is widely used and tested (55.9k GitHub stars), while our versions have had only a few spike runs. Someone who spawns this template already trusts BMAD because we recommend it, so we don't pick parts of it to replace with our own.

- **Replace**: BMAD covers the part, so our version goes.
- **Integrate**: BMAD does the work, and our wrapper stays around it. The wrapper is the CI workflows, budget caps, loop limits, context trimming (`trim-skills`), telemetry and cost reporting, and "a human merges".
- **Keep**: only for what BMAD does not provide.
- Where BMAD needs to get past one of our guardrails, the guardrail changes.

### Owner decisions on early findings

- `.agents/` is not protected, and that is accepted. v7's skill files live there, while `.claude/skills/bmad-*` only links to them. Our dev agents are unlikely to edit other agents.
- `_bmad/` and `_bmad-output/` are both unprotected. v7 skills write the output folder, and Sofia's store setup, `bmad setup` and `bmad-customize` edit `_bmad/config.toml` and `_bmad/custom/` through the agent (Guardrails). The owner chose to open all of `_bmad/` rather than only the config and custom files.
- `trim-skills.mjs` keeps the BMAD skills in CI, which is right because they are installed to be used. It keeps them because v7 installs them as links, which the script skips ([trim-skills.mjs:27](../../../scripts/trim-skills.mjs)). It should log that it found BMAD installed.
- `vendor.json` detection must recognise both a v6 and a v7 install and report which version is installed.

## Template parts

| Part | Verdict | Follow-up |
|---|---|---|
| Dev loop (`claude-dev`, `triage`, `qa-tester`, `fixer`, `claude.yml`) | integrate: `bmad-build-auto` does the work, `claude.yml` and a thin `claude-dev` stay as wrapper | D |
| Review (`reviewer`, CI `review` job) | integrate: `bmad-code-review` non-interactive, no-code; the job and the comment stay ours | E |
| Tickets and issue publishing | integrate (issue workflow), replace (planned `spec-to-issues`) | D, #23 |
| Model tiers and the #10 router | replace the plan for our own router config with `core.models`; keep `DEV_MODEL`/`REVIEW_MODEL` and the `dev:deepseek` pilot as wrapper | #10, D |
| Install, update and sync | integrate: BMAD's installer and migration, our pin record and checks | A, C |
| Project context | integrate: seed `CLAUDE.md`, then `bmad-project-context` | F |
| Eval and cost reporting | keep | none |
| Done versus merge | keep (matches) | none |

Skill paths below are relative to `.agents/skills/`.

**One fact applies to every v7 skill.** A v7 skill is not a prompt the agent reads directly. Its `SKILL.md` tells the agent to run `uv run --no-cache "{project-root}/_bmad/scripts/render_skill.py" … --require-version 2`, follow the workflow that prints, and stop if `uv` is unavailable (`bmad-build-auto/SKILL.md`, `bmad-agent-dev/SKILL.md`, and the same in every skill). Rendering writes into `_bmad/render/`, which v7 keeps gitignored (*release notes*, Setup). Today neither CI workflow installs `uv`, and `claude.yml` does not allow `Bash(uv run:*)` in `--allowedTools` (`.github/workflows/claude.yml:75`). So **every BMAD skill our CI agents are told to use would stop at its first command under v7.** The hook allows the command itself: it mentions `_bmad/` but does not write through a redirect or a mutating command (`.claude/hooks/protect-paths.mjs:17-21`).

### Dev loop: `claude-dev`, `triage`, `qa-tester`, `fixer`, `claude.yml`

**What v7 provides.** `bmad-agent-dev` (Amelia) coordinates four skills: `bmad-build` (one change with a person present), `bmad-build-auto` (one ticket with no person present), `bmad-code-review` and `bmad-walkthrough` (`bmad-agent-dev/workflow.md:3`). `bmad-build-auto` is "an internal single-ticket worker for teams building their own custom factory or unattended loop harness" (`bmad-build-auto/help/unattended-builds.md`). That is the role `claude-dev` plays in `claude.yml`. One invocation:

- Takes its intent from a ticket of the tree or from free text, such as an issue body. It halts `blocked` with `unclear intent` when it cannot resolve the intent; it never asks (`step-01-clarify-and-route.md`, Intent check and item 2).
- Requires a clean working tree and a branch that fits the intent (item 3). It names the plan after the issue number when there is one, for example `gh-47-fix-auth` (item 5).
- Writes a plan with Given/When/Then acceptance criteria and a `## Verification` section to `{initiative_folder}/plan-<slug>.md`. The initiative folder defaults to the output folder, `_bmad-output/` (`step-01-clarify-and-route.md`, item 1 and item 5; `workflow.md`, READY FOR DEVELOPMENT STANDARD).
- Implements in the session (`oneshot`, up to about 100 lines) or through a coding subagent (`full`). Subagents are mandatory: without them it halts `blocked` with `no subagents` (`customize.toml` `route_selection`; `workflow.md`, Subagents).
- Runs the plan's verification commands and checks that every row of the edge-case matrix has a passing test (`step-03-implement.md:55-59`).
- Reviews its own diff with lenses run as subagents (edge-case hunter, verification gap, intent alignment and others), triages the findings, patches and re-verifies. It stops after five review rounds (`customize.toml` `[[workflow.thorough_lenses]]`; `step-04-review.md`; `bmad-agent-dev/references/build.md:33`).
- Commits locally and stops at status `built`. Only a person or an orchestrator marks `done` (`step-04-review.md:178`; `help/unattended-builds.md`, Post-run checks: "Commit is local only").
- Records the outcome in the plan's frontmatter (`status`, `risk`, `followup_review_recommended`, `deferred`) and in `## Auto Run Result` (`workflow.md`, HALT; `help/unattended-builds.md`).
- Can be customised from `_bmad/custom/bmad-build-auto.toml`, including `workflow.on_complete`, an instruction run as the last step (`customize.toml`).

For several tickets, Amelia runs `bmad-build-auto` once per ready ticket. She honours the checkpoints a person set and stops when a checkpoint waits for a person (`bmad-agent-dev/references/unattended.md`). The separate module `bmad-loop` does this from a Python control loop in tmux. It is marked experimental and is meant for local overnight runs, not CI (`bmad/assets/modules.toml`, `code = "bmad-loop"`).

**What we have.** In `claude.yml`, an `@claude` mention starts `claude-dev` with `--max-turns 40`, a post-hoc budget alert (`MAX_COST_USD`), a model choice per issue, `trim-skills` and telemetry (`.github/workflows/claude.yml`). `claude-dev` runs its own loop: `triage` turns the issue into acceptance criteria, `qa-tester` writes the failing test, `claude-dev` implements, `qa-tester` runs the self-check, at most 2 `fixer` rounds and at most 3 `QUESTION:` fixers, then a push and `gh pr create` (`.claude/agents/claude-dev.md`). It only names BMAD in passing: "use `bmad-agent-dev` and `bmad-build` where they fit" (line 11).

**Conflicts.**

- `bmad-build-auto` writes its plan, `deferred-work.md` and any result file into `_bmad-output/`. `permissions.deny` and the hook block Edit/Write there (`.claude/settings.json`, `.claude/hooks/protect-paths.mjs:10`). That stops a build at its first file.
- CI has no `uv` and does not allow `uv run` (see above).
- `bmad-build-auto` commits locally and does not push or open a PR. That part stays ours.
- CLAUDE.md step 1 says to propose acceptance criteria and carry on; `bmad-build-auto` halts `blocked` on unclear intent instead. Under the verdict rule BMAD's behaviour wins. The wrapper turns the halt into a comment on the issue.
- CLAUDE.md step 2 and `reviewer.md:24` require the test to be written first. `bmad-build-auto` asks for no failing test first; after implementing, it requires a passing test for every row of the edge-case matrix and never edits a test to fit the code (`step-03-implement.md`, Matrix Test Audit). Under the verdict rule BMAD's behaviour wins: test-first goes, and "every acceptance criterion has a passing test" stays.
- Loop limits differ: v7 allows up to five review rounds inside a run, our fixer allows 2. Our outer bounds (`--max-turns 40`, the budget alert) still cap the whole run. `--max-turns 40` may be too low for plan, implement and review with lens subagents; the follow-up issue measures this.
- `bmad-build-auto` reviews its own diff, and the CI `review` job then reviews the PR again (see Review). That is two reviews per change. It is intentional: the second review runs with fresh context in CI.

**Verdict: integrate.**

- `claude.yml` stays the trigger and the wrapper: model choice, `--max-turns`, budget alert, `trim-skills`, telemetry, the overrun comment and "a human merges".
- It gains a `uv` setup step and `Bash(uv run:*)` in `--allowedTools`.
- `claude-dev` becomes a thin wrapper. It runs `bmad-build-auto` on the issue: on `ticket <ref>` when the issue was published from the tree, otherwise on the issue text. It then pushes and opens the PR with `Closes #<nr>`. On `blocked` it comments the reason from `## Auto Run Result` on the issue.
- The review's one fix round (an `@claude` comment on a PR, which `claude.yml` already handles) runs `bmad-build-auto` on the PR's branch with the handoff block from the `<!-- claude-review -->` comment as free-text intent. `claude-dev` then pushes to that branch and opens no new PR; on `blocked` it comments on the PR. Pointing the build at the existing `built` plan would only start a fresh self-review (`step-01-clarify-and-route.md`, Intent check), and the CI review's findings are not in that plan, because the review job's writes are discarded (Review). The handoff block is made for this: "one Markdown block a coding agent can fix the findings from without redoing the review" (`bmad-code-review/step-05-present.md:72`). Loop protection holds: the fix push re-runs the review with `PREVIOUS_REVIEWS=1`, which does not mention `@claude`.
- `triage`, `qa-tester` and `fixer` are replaced, because `bmad-build-auto` does acceptance criteria, implementation, verification (a passing test for every edge-case matrix row) and the repair loop. `qa-tester` may survive only as the self-check runner, if the plan's `## Verification` does not reliably include the project's `--check` commands; the follow-up issue decides that.
- `_bmad-output/` is opened to agents (see Guardrails).

**Reason.** `bmad-build-auto` is built for exactly the job `claude-dev` does: one ticket, unattended, from a harness. Under the verdict rule its plan, review and repair loop replace ours. What it leaves to the harness (push, PR, budget, turns, telemetry, merge) is the wrapper we keep.

### Review: `reviewer` and the CI `review` job

**What v7 provides.** `bmad-code-review` reviews a PR, branch, commit range or uncommitted work (`bmad-code-review/step-01-gather-context.md`, item 1).

- **Lenses.** It runs review lenses as context-free subagents: `quick`, or by default `thorough`, which includes edge-case hunter and verification gap (`customize.toml`, `review = "thorough"`, `[[workflow.quick_lenses]]`, `review-prompts/`).
- **Triage.** It verifies each finding against the code and sorts it into `decision-needed`, `patch`, `defer` or rejected, giving its reasons (`step-03-triage.md`, `step-04-route.md`).
- **CI switches.** Three switches matter for CI (`SKILL.md`, `customize.toml`):
  - `workflow.interactive=false` for "a bot, a CI job or another workflow". It never asks or halts, takes the branch diff against the default branch without confirming, and the printed listing becomes the deliverable (`step-01-gather-context.md`, `step-05-present.md`).
  - `workflow.fixes=handoff`, a "no-code review". Instead of patching, it writes one Markdown block that a coding agent can fix from (`step-05-present.md`). With the default `fixes = "apply"` and `interactive=false`, it applies every patch finding itself, without asking.
  - `handoff_delivery`, which says where that block goes; empty means the chat.
- **Plan file.** Given a plan file, it reviews against that plan's acceptance criteria, writes the findings under `## Code Review` in the plan, and adds `defer` findings to `deferred-work.md` (`step-05-present.md`, sections 2-3).

`bmad-review` (core tools) runs general lenses, including `adversarial` and `edge-case-hunter`, on code or documents (`bmad-review/customize.toml:108-119`). It replaces v6's `bmad-review-adversarial-general` and `bmad-review-edge-case-hunter`.

**What we have.** The `review` job in `ci.yml` runs after `check` on `claude/` branches (`.github/workflows/ci.yml:32-107`):

- It starts the `reviewer` agent in CI mode with `--max-turns 20`, a Sonnet default, and the read-only `--allowedTools "Read,Grep,Glob,Skill,Bash(gh pr view:*),…,Bash(gh pr comment:*),…"`.
- It adds a post-hoc budget alert (`MAX_COST_USD_REVIEW`, default 1) and telemetry.
- It counts earlier reviews in a workflow step (loop protection).

The `reviewer` agent checks each acceptance criterion for a test and checks the CLAUDE.md hard rules and ADRs. It runs `bmad-code-review` and the two v6 review skills "where installed" and verifies their points itself. It posts one `<!-- claude-review -->` comment and asks `@claude` for one fix round only on the first review (`.claude/agents/reviewer.md`).

**Conflicts.**

- No `uv` in the job and no `Bash(uv run:*)` (see above).
- The `--allowedTools` list has no subagent tool, but every `bmad-code-review` lens is "Launch a context-free subagent" (`customize.toml`). The lenses could not run in CI.
- CI starts the reviewer with `--agent reviewer` (`.github/workflows/ci.yml:76`), so the agent's `tools: Read, Grep, Glob, Bash` line (`.claude/agents/reviewer.md:6`) sets the session's tools. It lacks the subagent tool (`Agent`), `Skill`, and the Write and Edit the review's own files need. Without subagents, `bmad-code-review` does not fall back: it writes each lens prompt to a file and halts for a person to paste findings back (`step-02-review.md:26`), a dead end in CI. `--allowedTools` already lists `Skill`, but the `tools:` line probably cuts it off, so today's CI reviewer may never have loaded `bmad-code-review`; the follow-up issue verifies this. In session mode a reviewer started as a subagent cannot start lens subagents of its own, which is why session reviews become plain `bmad-code-review` in the main session (Verdict).
- `bmad-code-review` writes files on every run, also with `interactive=false`: the diff and the triage list to temp files outside the repository (`step-01-gather-context.md`, item 3; `step-03-triage.md:24`; later steps render the review from the triage file), and each `defer` finding to `deferred-work.md` in `_bmad-output/`, with or without a plan file (`step-05-present.md:42`). Given a plan file, it also appends a `## Code Review` block to the plan (`step-05-present.md:31`). The job's `--allowedTools` has no Write or Edit, and with `Bash(git diff:*)` only, the redirect may be refused. Leaving out the plan file does not make the review write-free.
- In CI it must run as `interactive=false` with `fixes=handoff`. Otherwise it would patch the PR in the review job, which only has `contents: read`.
- The two v6 skill names in `reviewer.md:22` no longer exist.
- Our checks for the CLAUDE.md hard rules and the ADRs are not a v7 lens. v7's quick lens does read `AGENTS.md`/`CLAUDE.md` "at the repository root and in the directories the diff touches; those are the rules" (`customize.toml`, `[[workflow.quick_lenses]]`). Whether the thorough lenses also cover the rules, the follow-up issue checks.

**Verdict: integrate.**

- The `review` job stays the wrapper: trigger, `needs: [check]`, model variable, `--max-turns`, budget alert, telemetry and the review count.
- The review itself becomes `bmad-code-review` with `interactive=false` and `fixes=handoff`, given the PR's plan file from `_bmad-output/` when the PR has one, so it reviews against the plan's acceptance criteria. The job adds `uv` and allows `uv run` and the subagent tool.
- The job allows Write and Edit for the review's own files (temp files, `deferred-work.md`, the plan's `## Code Review` block). They stay on the runner and are discarded with it. The job stays read-only towards GitHub: `permissions: contents: read` and no push in `--allowedTools`. Nothing is lost, because with `interactive=false` "the report text is the deliverable", holding everything the run wrote to files (`step-05-present.md:13`).
- `reviewer.md` keeps only what v7 does not do: post one `<!-- claude-review -->` comment holding the handoff block, the loop protection (the `@claude` line on the first review only), and the CLAUDE.md hard-rule check, if the thorough lenses don't cover it.
- The v6 second pass goes. `bmad-code-review`'s thorough set already holds edge-case hunter and verification gap.
- Session mode (a person asks for a review) becomes plain `bmad-code-review` or `bmad-review`.

**Reason.** `bmad-code-review` verifies and triages findings, which is what our reviewer did by hand around the v6 skills. Its handoff block is the input our one-round `@claude` fix needs. What it leaves to the harness (where the review is posted, how often a fix is requested, cost) is the wrapper.

### Tickets and issue publishing

**What v7 provides.** `bmad-agent-po` (Sofia) turns a brief, PRD or notes into a tree of programs, initiatives, epics and stories. The tree is Markdown files under the output folder, committed on the current branch; Sofia never pushes (`bmad-agent-po/references/board.md:3`; `config/repo-ticketing.toml`).

The tree can be published to a tracker. The GitHub store maps it like this (`config/github-ticketing.toml`):

- **Mapping.** An epic, story, spike or bug becomes an issue, and an initiative a milestone. Hierarchy uses sub-issues, prerequisites use blocked-by links, and type, status, `hitl`, `risk:*` and `P0`-`P3` use labels. `setup` creates the labels it needs and never recolours existing ones.
- **Requirements.** It uses `gh` 2.94 or later, and the tickets' ids are the repo's issue numbers. The project picks the store in `_bmad/custom/ticketing-store-config.toml`.
- **Publishing and sync.** Publishing records each issue number in the tree right away, so a rerun never files duplicates (*release notes*, Tickets). After each write, Sofia mirrors the tracker state back into the tree (`references/board.md:68`). On GitHub, `done` closes the issue (`github-ticketing.toml`, `write`).

`bmad-build-auto` takes a ticket as `ticket <ref>`, and a ref can be a tracker id (`references/board.md:11`; `bmad-agent-dev/references/unattended.md:17`).

**What we have.**

- The workflow is issue-driven. A person writes an issue (templates in `.github/ISSUE_TEMPLATE/bug.md` and `feature.md`), mentions `@claude`, and the PR closes it with `Closes #<nr>` when a person merges it (`CLAUDE.md`, Workflow per issue).
- `claude.yml` already allows `gh issue create`, `gh issue edit` and `gh label create` (`.github/workflows/claude.yml:75`).
- #23's draft design adds a planned `spec-to-issues` skill: it reads BMAD v6 story files and creates one issue per story with a `Spec:` line (`../agentic-boilerplate-issue-23/docs/superpowers/specs/2026-11-29-spec-system-design.md`, Design).

**Conflicts.**

- Sofia writes and commits the tree in `_bmad-output/`, and her store setup writes `_bmad/custom/ticketing-store-config.toml`. The deny rules block both (see Guardrails).
- Publishing is planning work a person does locally with Sofia. It is not part of the CI run, so `claude.yml` needs no change for it.
- The GitHub store needs `gh` 2.94+. Only the machines that publish with Sofia need it; CI does not, because publishing is not part of the CI run. Follow-up C states the minimum in the docs.
- Merging with `Closes #<nr>` closes the issue. For the GitHub store that is the same as `done`, which matches "a human merges". The plan in the tree stays `built` until Sofia mirrors the closed issue on her next query. That is expected, not a conflict.
- `ticket <ref>` in CI resolves through `tickets.py find`, which reads only the tree on disk (`tickets.py:1602`), and Sofia never pushes (`board.md:3`). The tree must be pushed to the default branch before an issue run, or the run halts with `ticket not resolved` (`bmad-build-auto/step-01-clarify-and-route.md:18`). On the GitHub store `mark` refuses (`tickets.py:1822`), but a blocked run then writes its reason into the plan itself (`bmad-build-auto/workflow.md:13-14`), so a single CI run still reports `blocked` correctly.

**Verdict: integrate**, for the issue workflow, and **replace** for the planned `spec-to-issues`.

- Under integrate, GitHub Issues stay the place where work starts and `@claude` stays the trigger. A project that plans with Sofia uses the GitHub store, so its stories arrive as issues. `claude-dev` first runs `tickets.py find` on the issue number. When that succeeds it hands `bmad-build-auto` a `ticket <nr>` instead of loose text. When it fails, for example because the tree was never pushed, it uses the issue text, which Sofia's publishing filled with the ticket, and says in the PR that the tree was missing.
- Hand-written issues keep working as free-text intent.
- Our issue templates stay, for hand-written bugs and features.
- Under replace, the planned `spec-to-issues` is dropped, because Sofia's publishing covers it, including sub-issues, blocked-by links and duplicate protection.

**Reason.** Sofia's GitHub store does what `spec-to-issues` was going to do, and more. Our part, an issue mention starting an unattended build that ends in a human-merged PR, is a harness around it.

### Model tiers (`core.models`) and the #10 router

**What v7 provides.** `core.models` names four tiers: `quick`, `standard`, `deep` and an optional `router`, "for System-1 decisioning/routing" (`bmad/references/setup.md`, Models).

- **Where tiers are set.** `bmad setup` offers them and saves them globally in `~/.bmad/config.toml` or in the project.
- **How they resolve.** A higher config layer replaces a lower one per tier, and `[core.models.<harness>]` overrides per harness (Claude Code, Codex and so on). An empty `quick`, `deep` or `router` falls back to `standard`, and an empty `standard` means the session model (`bmad/scripts/config_utils.py:322-334`).
- **How they are read.** `_bmad/scripts/resolve_config.py --resolve-models [--tier <t>]` returns the resolved list (lines 94-101, 190-192).
- **The catalog.** It suggests Claude Haiku for `quick`, Claude Sonnet and Claude Opus for `standard`, Claude Fable for `deep`, and Jev and Gemini Decision for `router` (`bmad/assets/model-catalog.toml`).

**No installed v7.0.0 skill reads a tier.** A search for `resolve-models`, `--tier` and `core.models` across `.agents/skills` finds only the `bmad` skill's own setup and scripts. The one other `--tier` hit is unrelated: `bmad-advanced-elicitation` uses it for method catalogs. The only model choice in a v7 skill is `bmad-deep-recon`'s own `subagent_models` (`bmad-deep-recon/customize.toml:93-98`). So the tiers are, for now, a place to record model preferences, and nothing in the method uses them. Rendering does not pick a model either: `bmad-build-auto` runs on the session model and its subagents inherit it.

**What we have.**

- ADR 0002 fixes a model per role: Opus for `claude-dev` and `fixer`, Sonnet for `qa-tester` and the CI review, Haiku for `triage`. Repository variables `DEV_MODEL` and `REVIEW_MODEL` pass `--model` (`docs/agentic/adr/0002-model-allocation.md`; `.github/workflows/claude.yml:42-63`).
- The model is chosen per issue only by the opt-in `dev:deepseek` label (ADR 0007).
- #10's spike 4 tests a per-issue router (Jev, Haiku, a triage rule) choosing Sonnet or Opus. Every router picked Opus on T1-T6 (`.superpowers/router-spike/HANDOFF.md`).

**Conflicts.**

- None today, because no v7 skill reads the tiers.
- Once `triage`, `qa-tester` and `fixer` are replaced (Dev loop), most of ADR 0002's rows go: `bmad-build-auto` and its subagents run on the model the workflow passes to the session.
- ADR 0002 must be rewritten for the integrated loop: `DEV_MODEL` for the build run, `REVIEW_MODEL` for the review job.

**Verdict: replace the plan for our own router; keep the workflow-level model choice for now.**

- If the template ever chooses a model per tier or per issue, it reads `core.models` (via `resolve_config.py --resolve-models`) instead of inventing its own config. A router step in `claude.yml` would read the `router` tier to decide `quick`/`standard`/`deep` and map that to `--model`.
- Until then, `DEV_MODEL` and `REVIEW_MODEL` stay as workflow wrapper. A step could run `resolve_config.py --resolve-models --tier <t> --harness claude-code` and pass its first entry as `--model`, but that would lose three things BMAD's tiers lack:
  - **Agents cannot change it.** Repository variables live outside the repo. `_bmad/config.toml` is agent-writable once B lands, so a PR fix round could raise the model of its own later runs, and the budget alert only fires afterwards.
  - **Provider and secret.** A tier entry holds only `model` and `tool` (`bmad/scripts/config_utils.py:258-259`). The `dev:deepseek` route also needs a base URL and its own secret, and refuses to fall back to the Anthropic key (`.github/workflows/claude.yml:51-59`).
  - **The per-role split.** The catalog puts both Claude Sonnet and Claude Opus in `standard` (`bmad/assets/model-catalog.toml`), so "Opus for the build, Sonnet for the review" would need a role-to-tier mapping of our own. No v7 skill reads the tiers, so our workflow would be their only reader.
- **`dev:deepseek` (ADR 0007): keep**, as wrapper and still a pilot. BMAD has no provider or base-URL concept, so nothing overlaps and the verdict rule does not apply. Whether DeepSeek's Anthropic-compatible endpoint carries `bmad-build-auto`'s subagent and Skill calls is unverified; D's sample run uses Anthropic only.

**Reason.** v7 now owns the vocabulary and the config for model tiers, including a router tier with Jev in its catalog. A separate template router config would duplicate it. v7 does not yet route anything itself, so there is nothing to integrate beyond reading its config.

### Install, update and sync: `init.mjs`, `vendor.mjs`, `sync.mjs`, `staleness.mjs`

**What v7 provides.**

- **Installer.** `npx bmad-method` (Node 22+, from `bmad-code-org/bmad-installer`) is a wrapper over the Skills CLI. It runs headless: `npx bmad-method install -d <dir> -m method -t claude-code -y`, with `update`, `status` and `--copy` when symlinks fail on Windows (*installer README*). It guards v6 projects before upgrading. When this was written it was not on npm yet: `latest` was still `6.12.4` (see v6 references). Since 2026-11-30, `latest` is 7.1.0 (see BMAD pin).
- **Direct install.** `npx skills add bmad-code-org/BMAD-METHOD/skills/<module> --skill '*'`, with `#<ref>` for a branch or tag (*release notes*, Breaking).
- **Setup and migration.** `bmad setup` writes `_bmad/` and the config. It checks for updates "with cached startup checks", keeps a tag-pinned install on its tag, and runs v6 migration: `bmad migrate method`, with a backup to `.v6-v7-migration-backup-<datetime>/` (`bmad/references/setup.md`; `bmad/scripts/setup.py:1776-1802`; `bmad/scripts/migrate_v6.py`).

**What we have.**

- `vendor.json` pins BMAD and graphify with an install command and a detect rule. `vendor.mjs list`/`verify` reports whether the installed version matches the pin, read-only and offline (`docs/agentic/vendoring.md`).
- `init.mjs` fills in placeholders, deletes template-only files and runs the lean step. It does not install BMAD.
- `sync.mjs` updates template-owned files in a spawned project. It never touches `vendored` paths (`layers.json`).
- `staleness.mjs` compares pins with npm and PyPI. It is run by hand (ADR 0010).

**Conflicts.**

- The detect rule reads `_bmad/_config/manifest.yaml`, which v7 does not have.
- The pin's source is npm, which has no v7.
- `staleness.mjs` has no GitHub-tags source (see v6 references). Since v7 reached npm on 2026-11-30, it does not need one.
- `sync.mjs` and `bmad` updates do not overlap: one moves template files, the other moves BMAD skills.
- When someone starts the `bmad` skill, its first turn checks the installed modules against their source and offers newer versions (`bmad/SKILL.md:17`; `bmad/scripts/setup.py:1776-1812`). On yes it runs `npx skills update` in the agent session (`bmad/references/setup.md:39`). That moves the install past `vendor.json` without a human changing the pin. `vendor.mjs verify` then fails, because it exits 1 on another version (`scripts/vendor.mjs:7`), so the drift is caught, and the vendoring guide must say to update through the pin instead.

**Verdict: integrate.**

- `vendor.json` stays our pin record, since it also covers graphify, and BMAD has no record of "the version this template was tested with".
- Its BMAD entry points at BMAD's own installer, the headless `npx bmad-method@<pin> install … -t claude-code -y`. v7 has been on npm since 2026-11-30, so the earlier `npx skills add …#v7.0.0` fallback is no longer needed.
- Detection reads both layouts and reports the version (owner decision).
- Upgrades are BMAD's own (`npx bmad-method update`, `bmad setup`, `bmad migrate method`) and the vendoring guide says so. A human still runs them and changes the pin (ADR 0010, CLAUDE.md "Staying current").
- `staleness.mjs` keeps checking BMAD against npm. (This first said GitHub tags, before v7 was on npm.)
- `init.mjs` and `sync.mjs` stay as they are.

**Reason.** Installing and migrating BMAD is BMAD's job and v7 does it well, including v6 migration. The template only has to record which version it was tested with and check it, which BMAD doesn't do for us.

### Project context: seeded `CLAUDE.md` and `bmad-project-context`

**What v7 provides.** `bmad-project-context` writes and maintains "a small verified block inside `AGENTS.md`" between `<!-- bmad:context -->` markers. The block has a provenance line naming the commit it was verified against (`bmad-project-context/SKILL.md:8`; `references/template.md`).

- It covers orientation, policy, where things are, running and verifying, conventions, and known pitfalls. Pitfalls are recorded from observed agent mistakes.
- On adoption it moves existing instructions into the block and proposes reducing `CLAUDE.md` to `@AGENTS.md`, "once that import is verified for every harness in use". No instruction may live in two loaded files (`SKILL.md:97`).
- It is a conversation: it asks what rules the user brings and interviews the gaps (steps 2 and 4). The method's install message recommends it as the next step after installing (`bmod-method/bmod.toml`, `post_install_message`).

**What we have.** A seeded `CLAUDE.md` with `{{PROJECT_NAME}}`, `{{PROJECT_DESCRIPTION}}` and `{{CHECK_COMMANDS}}` that `init.mjs` fills in, holding the hard rules and the workflow per issue. CODEOWNERS makes the owner its reviewer, and `reviewer.md` checks changes against it.

**Conflicts.**

- If a developer runs `bmad-project-context` after spawning, it adopts our `CLAUDE.md` and moves its instructions into the `AGENTS.md` block. Refreshes then overwrite the block, so template text inside it is the project's from then on. That fits `CLAUDE.md` being seeded (project-owned after spawn).
- Our CI agents must still see the rules. Claude Code reads `CLAUDE.md`, and `@AGENTS.md` imports the block. The follow-up issue verifies the import works in `claude-code-action`.

**Verdict: integrate.**

- `init.mjs` keeps seeding the rules, because the workflow-per-issue rules are what make the CI loop work.
- The docs and the init output recommend running `bmad-project-context` once after spawning to adopt them into `AGENTS.md`, plus later refreshes and pitfalls.
- The template does not write its own `AGENTS.md` block, because the block format and its verification are BMAD's.

**Reason.** BMAD maintains the instruction file better than a one-time seed does: it verifies the block, refreshes it and records pitfalls. But it starts from what the user brings, and our seed is exactly that input.

### Eval and cost reporting: `bmad-eval` and `telemetry.mjs`

**What v7 provides.** `bmad-eval` evaluates a skill: quality, baseline, variant and trigger runs, each "in a clean room outside the project", with token and tool accounting per run and gitignored `.eval-results/` (`bmad-eval/SKILL.md:32`; *release notes*, Toolsmith module).

**What we have.** `telemetry.mjs` reads the execution file of each CI agent run, reports cost per model, flags a budget overrun (ADR 0003) and uploads `telemetry.jsonl` as an artifact (`.github/workflows/claude.yml:77-103`).

**Conflicts.** None. `bmad-eval` measures a skill offline before it is trusted. Our telemetry measures what real CI runs cost.

**Verdict: keep.** **Reason:** different jobs. BMAD does not report the cost of a CI run.

### Done versus merge

**What v7 provides.** Builds stop at `built`. `done` and `dropped` are set only through Sofia, by a person or an orchestrator (`bmad-agent-dev/workflow.md:62`; `bmad-build-auto/help/unattended-builds.md`). `bmad-code-review` never changes a plan's status (`bmad-code-review/step-05-present.md`, Rules).

**What we have.** "A human merges"; agents may not merge (`gh pr merge` is denied in `.claude/settings.json`).

**Conflicts.** None. With the GitHub store, merging with `Closes #<nr>` closes the issue, which is `done` (see Tickets).

**Verdict: keep** (matches). **Reason:** the same rule from both sides. Our deny rule enforces what BMAD only states.

## Guardrails

None of these is provided by BMAD; the question is only what v7 changes for them.

| Guardrail | What v7 changes | Conflict | Verdict |
|---|---|---|---|
| **Protected paths: `permissions.deny`** (`.claude/settings.json`) and **the protect-paths hook** (`.claude/hooks/protect-paths.mjs`) | `bmad-build`, `bmad-build-auto`, `bmad-code-review` (with a plan) and Sofia all write into the output folder `_bmad-output/`: plans, `deferred-work.md`, result files, the ticket tree (Dev loop, Review, Tickets). Three skills edit `_bmad/` directly: Sofia's store setup writes `_bmad/custom/ticketing-store-config.toml` (`bmad-agent-po/references/store-setup.md`, step 2), `bmad setup` edits answers in `_bmad/config.toml` or `_bmad/custom/config.user.toml` (`bmad/references/setup.md`, Answers; `bmad/scripts/setup.py:177-178`), and `bmad-customize` writes `_bmad/custom/<skill>.toml` and `_bmad/custom/facilitate-templates/` (`bmad-customize/SKILL.md:8,82,103`). Rendering writes `_bmad/render/` through a script. Skill files move to `.agents/skills/`. | Agents cannot write `_bmad-output/` or `_bmad/` with Edit/Write, so no v7 build or ticket skill, no store setup, no setup answer and no customisation can run under our rules. Only the `uv run` script writes (`_bmad/render/`, `_bmad/scripts/`) get through the hook (no redirect, no mutating command). | **Change.** Remove both `_bmad/**` and `_bmad-output/**` from the deny rules and the hook: under the verdict rule BMAD's working folder and its config must be writable (owner decision: all of `_bmad/`, not only config and custom). `.agents/` stays unprotected (owner decision). Record this in a new ADR that supersedes the BMAD part of ADR 0004, and update `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `architecture.md`, `decisions.md`, `security-model.md` and `tests/agentic/protect-paths.test.mjs`. |
| **CODEOWNERS** (`.github/CODEOWNERS`) | Nothing: it names `/.github/`, `/.claude/`, `/docs/adr/` and `/CLAUDE.md`, none of them v7 paths. | If `bmad-project-context` reduces `CLAUDE.md` to `@AGENTS.md`, the rules move to a file CODEOWNERS does not name. | **Keep**, and add `/AGENTS.md`. |
| **File-ownership layers** (`layers.json`) | Skills live in `.agents/skills/`, plus `skills-lock.json` and `bmod-*` record skills. | The `vendored` layer misses them, so `sync.mjs` and the docs treat them as project files. | **Keep**, and add `.agents/skills/bmad*/**`, `.agents/skills/bmod-*/**`, `.claude/skills/bmod-*/**` and `skills-lock.json` to `vendored`. |
| **Budget cap and loop limits** (ADR 0003) | `bmad-build-auto` has its own repair loop (up to five review rounds) and spawns lens subagents (Dev loop). | The inner limit changes from our 2 fixer rounds to BMAD's. The outer bounds (`--max-turns`, `timeout-minutes`, the post-hoc cost alert) still hold, but their defaults (40 turns, $5 dev, 20 turns and $1 review) were set for our loop. | **Keep**, as wrapper. ADR 0003's "2 fixer rounds" becomes "BMAD's review limit inside a run, one automated review round across runs". The defaults are re-measured on the first integrated runs. |
| **Context trimming** (`scripts/trim-skills.mjs`) | v7 skills under `.claude/skills/` are links, which the script skips (`scripts/trim-skills.mjs:27`). v7 skills also need `bmad`, `bmod-core-tools` and `bmod-method` to resolve. | With links, none: BMAD skills are kept, which is right (owner decision). With a `--copy` install they are real folders and the script deletes those off the keep list, including `bmad`, `bmod-core-tools` and `bmod-method`. | **Keep**, keep `bmad`/`bmad-*`/`bmod-*` folders by prefix, and log that BMAD is installed (owner decision; follow-up A). |
| **Telemetry** (`scripts/telemetry.mjs`) | Subagent spend inside a v7 run (lenses, coding subagent) shows up in the same execution file. | None known. | **Keep** (see Eval and cost reporting). |
| **Lean per-project settings** (ADR 0011) | v7 skills are project skills, which `lean` leaves out on purpose (`scripts/lean-plan.mjs:40-42`). A full v7 install adds about 31 skills, and every description costs context in local sessions. | None in `lean` itself. The size is set by which BMAD modules are installed. | **Keep.** The pin recommendation installs only `core-tools` and `method` (see below). |
| **Staleness** (ADR 0010) | BMAD v7 first came only from GitHub tags. It has been on npm since 2026-11-30. `bmad` also checks for updates itself. | `staleness.mjs` reads npm, so it sees v7 once the pin moves (v6 references). | **Keep** (manual, ADR 0010). No new source is needed, because the npm check covers v7. BMAD's own check lacks two things: one read-only report with an exit code across the template release, every vendored pin and the SHA-pinned actions (`scripts/staleness.mjs:7-14`), where BMAD covers only its modules; and a comparison of the pin record (`vendor.json`, what the template ships) with new releases, where BMAD compares only the installed copy. The `bmad` skill's own update offer stays, as BMAD's in-session duplicate. It is harmless while `vendor.mjs verify` catches the drift (Install section). |
| **graphify** (ADR 0006) | 3.3 MB of skill text in `.agents/skills/`. | ADR 0006 excludes `.claude/skills` and `_bmad*` but not `.agents/`. | **Keep**, and exclude `.agents/`. |

## v6 references

Every template file that names a v6 path, v6 skill or the v6 pin, with what it becomes under v7. Source: a search for `_bmad`, `bmad-*`, `epics.md`, `sprint-status`, `stories.yaml` and `6.12` across the tracked files (59 hits in 25 files). Paths that stay the same in v7 are marked *unchanged*: `_bmad/`, `_bmad/custom/` and the output folder `_bmad-output/` all still exist. The output folder is the default of `core.output_folder` (`_bmad/config.toml`).

What v7 changes in the layout:

- Skills are installed into `.agents/skills/<name>/` and linked from `.claude/skills/<name>`. Who installed what is recorded in `skills-lock.json` at the root.
- `_bmad/_config/` (with `manifest.yaml`) is gone. In v7 a v6 project is recognised by that folder (*release notes*, Breaking), and `migrate_v6.py` lists `_config/manifest.yaml` as a v6 leftover to remove (`.agents/skills/bmad/scripts/migrate_v6.py:75`). The installed version is now `version` in the `[bmod]` table of each module record, for example `.agents/skills/bmod-method/bmod.toml` (`version = "7.0.0"`).
- `bmad-help` is renamed `bmad` (*release notes*, Breaking).
- v7 has no `epics.md`, `sprint-status.yaml` or `stories.yaml`. The template names none of these, so nothing changes for them.
- The npm package `bmad-method` has no v7 yet: `npm view bmad-method dist-tags` shows `latest: 6.12.4` on 2026-11-29. v7 installs with `npx skills add bmad-code-org/BMAD-METHOD/skills/<module> --skill '*'` (or with the `bmad-installer` wrapper once it is published). It is pinned through a tag ref recorded in `skills-lock.json` (`.agents/skills/bmad/scripts/setup.py:1817-1830`).

| File | What it names | v7 equivalent |
|---|---|---|
| `vendor.json` | pin `6.12.0`, npm package `bmad-method`, install `npx bmad-method@6.12.0 install`, detect `_bmad/_config/manifest.yaml` | Pin `7.1.0`, npm package `bmad-method`, install `npx bmad-method@7.1.0 install -m method -t claude-code -y` (updated 2026-12-01: first written as 7.0.0 from GitHub, before v7 was on npm). Detect: `.agents/skills/bmod-method/bmod.toml`, pattern `version = "(…)"`; also recognise a v6 install by `_bmad/_config/manifest.yaml` (owner decision). See "BMAD pin and prerequisites". |
| `layers.json` | `vendored`: `_bmad/**`, `.claude/skills/bmad-*/**`; `project`: `_bmad/custom/**`, `_bmad-output/**` | `_bmad/**`, `_bmad/custom/**` and `_bmad-output/**` unchanged. `vendored` gains `.agents/skills/bmad*/**`, `.agents/skills/bmod-*/**`, `.claude/skills/bmod-*/**` and `skills-lock.json`. |
| `.claude/settings.json` | deny Edit/Write on `_bmad/**` and `_bmad-output/**` | Both rules go: v7 build skills write `_bmad-output/`, and setup, store setup and `bmad-customize` edit `_bmad/` (see "Guardrails"). |
| `.claude/hooks/protect-paths.mjs` | `_bmad/`, `_bmad-output/` (lines 9, 10, 18) | As `settings.json`. |
| `.claude/agents/claude-dev.md` | `bmad-agent-dev`, `bmad-build` | Same names in v7. The verdict in "Template parts" decides what the agent becomes. |
| `.claude/agents/qa-tester.md` | `bmad-qa-generate-e2e-tests` | Same name in v7. |
| `.claude/agents/reviewer.md` | `_bmad/`, `bmad-code-review`, `bmad-review-adversarial-general`, `bmad-review-edge-case-hunter` | `bmad-code-review` same name. The other two are lenses of `bmad-review` in v7. `_bmad/` check unchanged. |
| `.github/workflows/ci.yml`, `claude.yml` | `trim-skills.mjs` keep list `bmad-agent-dev bmad-build bmad-qa-generate-e2e-tests bmad-code-review` | Same names in v7. The list needs no change: follow-up A makes `trim-skills` keep every `bmad`, `bmad-*` and `bmod-*` folder, linked or copied, which covers what those skills load (`bmad`, `bmod-core-tools`, `bmod-method`) and `bmad-build-auto`/`bmad-review` where the verdicts use them. |
| `scripts/commands.json` | example `trim-skills.mjs bmad-agent-dev bmad-code-review` | Unchanged (an example only). |
| `CLAUDE.md` | `_bmad/`, `_bmad-output/` as protected paths | Follows the guardrail verdict: neither stays protected. |
| `README.md` | protected paths (line 16), the layers table (`_bmad/`, `_bmad/custom`, lines 113-114) | Follows the guardrail verdict. The layers table adds `.agents/skills`. |
| `CONTRIBUTING.md` | protected paths (line 22) | Follows the guardrail verdict. |
| `docs/agentic/architecture.md` | the four BMAD skills (line 65), protected paths (73), layers table (82-83) | Skill names unchanged. Protected paths and layers as above. |
| `docs/agentic/adr/0004-protected-paths.md` | `_bmad/`, `_bmad-output/` | Needs a new ADR or an amendment for unprotecting `_bmad/` and `_bmad-output/` and the accepted unprotected `.agents/`. |
| `docs/agentic/decisions.md`, `security-model.md` | `_bmad/`, `_bmad-output/` | Follows the guardrail verdict. |
| `docs/agentic/adr/0006-knowledge-graph.md` | `_bmad*` (graphify ignore) | Add `.agents/`, so graphify does not index the 3.3 MB of skills. |
| `docs/agentic/vendoring.md` | customisations in `_bmad/custom` | Unchanged. Install text changes with `vendor.json`. |
| `tests/agentic/protect-paths.test.mjs` | `_bmad/core.md`, `_bmad-output/plan.md` as blocked | Follows the guardrail verdict. |
| `tests/agentic/staleness.test.mjs` | npm `bmad-method` `6.12.x` fixtures | Fixtures move to `7.x`. The source stays npm, because v7 has been on npm since 2026-11-30, so `scripts/staleness.mjs` needs no new source type. |
| `tests/agentic/trim-skills.test.mjs` | `bmad-build` as a fixture skill | Unchanged. Add a case for a linked skill folder (the v7 layout). |
| `tests/agentic/layers-match.test.mjs` | `bmad-help` as a fixture name | Unchanged (it tests glob matching). It could be renamed `bmad` for clarity. |
| `docs/superpowers/specs/2026-11-23-boilerplate-design.md`, `2026-11-24-documentation-pass-design.md` | `_bmad/`, `_bmad/custom` | History; leave as is. |

## BMAD pin and prerequisites

**Recommendation: pin 7.1.0** (first written as 7.0.0; updated 2026-12-01, see below), installing only the `core-tools` and `method` modules. Move the pin in the same release as the CI and guardrail work (follow-ups B to E), not before it.

- **Why 7.x.**
  - Every replace and integrate verdict above depends on v7 features v6.12 lacks: `bmad-build-auto` with plan status and halts, `bmad-code-review` with `interactive=false` and `fixes=handoff`, the ticket tree and GitHub store, and `core.models`.
  - Staying on 6.12 would keep the template's own versions of all of these, which the verdict rule rejects.
  - v6.12 is maintained for bug fixes only (`npx bmad-method@6 install`, *release notes*).
- **Why not right now.**
  - When this was written, v7.0.0 was one day old and its installer was not on npm yet. Update 2026-12-01: `bmad-method` 7.0.0 and 7.1.0 are on npm (`latest` is 7.1.0). 7.0.1 fixes one bug in migrating spec folders. 7.1.0 adds a project-local `_bmad/` that also works in git worktrees, cross-skill rules in `_bmad/custom/rules.toml` and module config defaults. Neither touches what the verdicts rely on (*v7.0.1 and v7.1.0 release notes*).
  - Moving the pin before the CI changes (uv, `uv run`, the subagent tool, the `_bmad/` and `_bmad-output/` guardrail) would break the BMAD skills our CI agents name today. v6 skills were plain Markdown; v7 skills stop without `uv` (Template parts).
  - The pin moves in the same release as the CI and guardrail work.
- **Why only `core-tools` and `method`.**
  - The CI loop needs only these.
  - `toolsmith`, `founder` and `creative` add skills whose descriptions cost context in every local session (Guardrails, lean).
  - The installer's `--yes` without `--modules` also installs `toolsmith`, so the install command must name `-m method` (*installer README*).
  - A project can add modules itself.
- **Migration for existing spawned projects.** A project on 6.12 upgrades with `bmad setup` and `bmad migrate method` (*release notes*). `migrate_v6.py --clean` backs up `_bmad/` first. This is a human step, like every upgrade (ADR 0010).

**New prerequisites for spawned projects.**

| Prerequisite | Today | Under v7 |
|---|---|---|
| Node | 22, in all three workflows and the contributing guide (`.github/workflows/*.yml`; `CONTRIBUTING.md`) | Node 22+ (installer). No change. |
| `uv` with Python 3.11+ | Only suggested for graphify (`vendor.json`) | **Required** wherever a BMAD skill runs: developer machines, `claude.yml` and the `review` job (`astral-sh/setup-uv`, pinned by SHA like the other actions). `resolve_config.py` refuses Python < 3.11 (`bmad/scripts/resolve_config.py:31`). |
| `gh` 2.94+ | Any `gh` | Only for projects that publish tickets with Sofia's GitHub store (`bmad-agent-po/config/github-ticketing.toml`). |
| Symlinks | Not needed | The Skills CLI links `.claude/skills/*` to `.agents/skills/*`. On Windows without symlink rights, install with `--copy` (*installer README*). |

`check.mjs` should report `uv` (and its Python) when BMAD is installed, the way it reports secrets today.

## Notes for #23 and #10

### #23: swappable spec system

The draft design (v6-based, uncommitted, worktree `../agentic-boilerplate-issue-23`) changes as follows:

- **`spec-to-issues` is dropped.** Sofia's GitHub store publishes the tree as issues with sub-issues, blocked-by links and duplicate protection (Tickets).
- **The BMAD preset becomes v7.**
  - Specs are the ticket tree under `core.output_folder` (`epic-*/epic-*.md`, story files), not v6 `epics.md` and story files.
  - "`triage` reads the story file" becomes "`bmad-build-auto` resolves `ticket <ref>`" (Dev loop).
  - `triage` itself is replaced.
- **"Agents may edit specs" needs restating.** In v7 a build never writes a ticket file, except a one-line note through `tickets.py note`; Sofia edits tickets (`bmad-build-auto/step-01-clarify-and-route.md`, Ticket resolution). Under "stay close to BMAD's intended way" and the verdict rule, CI build agents do not edit specs, and Sofia (with a person) does. Either way, `_bmad-output/` must be writable (Guardrails).
- **What is left of "swappable".** The contract (where specs live, which skills to keep, how a ticket reaches the build) is still meaningful if a project uses no BMAD or another system. But the BMAD path no longer needs template code beyond what the follow-ups below add.
- **Decision for the owner.** Either re-scope #23 to "choose BMAD v7 or none at init", with `.claude/spec-system.json` as the switch, or close it because v7 plus the follow-ups covers the BMAD path and nobody has asked for another system yet. Recommendation: re-scope, but only after the follow-ups below are merged, so it builds on the v7 layout.

### #10: model router

- **v7 owns the router vocabulary.** It defines a `router` tier with Jev and Gemini Decision in its catalog, but no v7.0.0 skill reads any tier (Model tiers).
- **The spike's Task 5 (paid builds) should not run now.** It would measure Sonnet versus Opus on the template's current loop (`claude-dev` with `triage`/`qa-tester`/`fixer`), which the Dev loop verdict replaces with `bmad-build-auto`. Its results would not carry over.
- **Write up Tasks 1-4 as they stand** (every router picked Opus on T1-T6) and pause the spike until the integrated loop has run in CI. Telemetry from those runs gives the cost baseline a router would have to beat.
- **Any later template router reads and writes `core.models`.** It uses the `router` tier to decide and `quick`/`standard`/`deep` for the models. A CI step resolves a tier with `_bmad/scripts/resolve_config.py --resolve-models --tier <t>` and passes `--model`. No template-specific router config.
- **ADR 0002 is rewritten by the dev-loop follow-up.** The roles it allocates (`fixer`, `qa-tester`, `triage`) go away.

## Follow-up issues

The owner reviewed and approved drafts A to F on 2026-12-01, with the changes made in that review. Order: A can ship on its own now. B to E belong in one release, because moving the pin (C) breaks the BMAD skills the CI agents name today unless D and E land with it. F is independent.

### A. Detect BMAD v6 and v7, and log BMAD in `trim-skills`

- **What.** Two changes from the owner's decisions:
  - `vendor.mjs` recognises a v6 install (`_bmad/_config/manifest.yaml`) and a v7 install (`version` in `.agents/skills/bmod-method/bmod.toml`, or `.claude/skills/bmod-method/bmod.toml` after a `--copy` install). It reports which version is installed. With neither, it says BMAD is missing.
  - `trim-skills.mjs` never removes `bmad`, `bmad-*` or `bmod-*` folders, whether linked or copied, whatever the keep list says. A `--copy` install makes them real folders, which the current loop deletes (`scripts/trim-skills.mjs:28`), and D and E need `bmad`, `bmod-core-tools`, `bmod-method`, `bmad-build-auto` and `bmad-review`. It prints one line when it finds BMAD installed (`_bmad/` exists, or `bmad-*`/`bmod-*` entries under `.claude/skills/`), saying the BMAD skills are kept.
- **Why.** The v6 detect rule finds nothing on a v7 install. The trim step is silent about why BMAD skills survive.
- **Acceptance criteria.**
  - Given a fixture with a v6 manifest, `vendor.mjs verify` reports `6.x`.
  - Given a fixture with a v7 `bmod.toml`, it reports `7.0.0`.
  - Given neither, it reports BMAD missing and prints the install command.
  - Given a skills folder holding linked `bmad-*` folders, `trim-skills.mjs` prints the BMAD line and removes no BMAD skill.
  - Given real (copied) `bmad`, `bmad-*` and `bmod-*` folders that are not on the keep list, none is removed, and a non-BMAD skill off the list still is.
- **Files.** `vendor.json` (`detect` holds two rules), `scripts/vendor.mjs`, `scripts/trim-skills.mjs`, `tests/agentic/vendor.test.mjs`, `tests/agentic/trim-skills.test.mjs`, `docs/agentic/vendoring.md`.

### B. Let agents write BMAD's folders

- **What.**
  - Remove `_bmad/**` and `_bmad-output/**` from `permissions.deny` and from the hook.
  - Record in a new ADR, which supersedes the BMAD part of ADR 0004, that `_bmad-output/` is BMAD's working folder, that `_bmad/` holds config and customisations BMAD's skills edit through the agent, and that `.agents/` is left unprotected (owner decisions).
  - Add `/AGENTS.md`, `/_bmad/config.toml` and `/_bmad/custom/` to CODEOWNERS. Agents may write BMAD's config and customisations, but a PR that changes them needs the owner's review, because `_bmad/custom/` can change how BMAD's own skills build and review. `_bmad-output/` stays without an owner.
  - The ADR number is coordinated with #25, which plans ADRs 0012 to 0014. #25's accepted-risks ADR lists the unprotected `_bmad/` and `_bmad-output/`.
- **Why.** v7 build, review and ticket skills write plans, deferred work and the ticket tree into `_bmad-output/`. Sofia's store setup, `bmad setup` answers and `bmad-customize` edit `_bmad/config.toml` and `_bmad/custom/` (Guardrails).
- **Acceptance criteria.**
  - The hook allows Edit/Write to `_bmad-output/plan.md`, `_bmad/config.toml` and `_bmad/custom/bmad-build-auto.toml`, and still blocks `.claude/` and `.github/workflows/`.
  - `settings.json` has no `_bmad` or `_bmad-output` deny rule.
  - The ADR exists and ADR 0004 links it.
  - CODEOWNERS names `/AGENTS.md`, `/_bmad/config.toml` and `/_bmad/custom/`, and has no `_bmad-output` line.
  - `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `architecture.md`, `decisions.md` and `security-model.md` name only the remaining protected paths.
- **Files.** `.claude/settings.json`, `.claude/hooks/protect-paths.mjs`, `tests/agentic/protect-paths.test.mjs`, `.github/CODEOWNERS`, a new ADR in `docs/agentic/adr/`, and the docs listed. Protected paths: a human makes this change.

### C. Move the BMAD pin to 7.1.0 (`core-tools` and `method`)

- **What.**
  - Pin `7.1.0`. The source stays npm `bmad-method`. Install with `npx bmad-method@7.1.0 install -m method -t claude-code -y`, after checking these flags against the 7.1.0 installer. If a newer 7.x has been released by the time this is done, pin that one after reading its release notes.
  - Add `.agents/skills/bmad/**`, `.agents/skills/bmad-*/**`, `.agents/skills/bmod-*/**`, `.claude/skills/bmad/**`, `.claude/skills/bmod-*/**` and `skills-lock.json` to the `vendored` layer. `.claude/skills/bmad-*/**` is already there.
  - `staleness.mjs` keeps checking BMAD against npm, as it does today. No code change is needed there.
  - graphify excludes `.agents/` (ADR 0006).
  - `check.mjs` reports `uv` and Python 3.11+ when BMAD is installed.
  - Both workflows install `uv` (`astral-sh/setup-uv`, SHA-pinned).
  - Docs state the prerequisites and the v6-to-v7 migration (`bmad setup`, `bmad migrate method`).
- **Why.** Every replace and integrate verdict needs v7 (BMAD pin and prerequisites).
- **Acceptance criteria.**
  - `vendor.mjs verify` passes on a v7.1.0 install and fails on 6.12 with the install command.
  - `staleness.mjs` reports the latest `bmad-method` version from a test npm registry against the 7.1.0 pin.
  - The layers-match test covers the new vendored paths.
  - `check.mjs` flags a missing `uv`.
  - Both workflows have a `uv` step.
  - The vendoring guide and README list Node 22+, `uv` with Python 3.11+, `--copy` for Windows without symlinks, and `gh` 2.94+ for projects that publish with Sofia's GitHub store.
  - The vendoring guide says to update BMAD through the pin (change `vendor.json`, then reinstall at the new tag), not through the `bmad` skill's update offer, which leaves `vendor.mjs verify` failing.
- **Files.** `vendor.json`, `scripts/{vendor,staleness,check}.mjs` and their tests, `layers.json`, `tests/agentic/layers-match.test.mjs`, `docs/agentic/adr/0006-knowledge-graph.md`, `docs/agentic/vendoring.md`, `README.md`, `.github/workflows/{claude,ci}.yml` (human).

### D. Run the dev loop on `bmad-build-auto`

- **What.**
  - `claude-dev` becomes a thin wrapper: run `bmad-build-auto` on the issue (`ticket <nr>` when `tickets.py find <nr>` succeeds on the checkout, otherwise the issue text, with a PR note that the tree was missing when the issue carries one of the store's status labels, `backlog`, `in-progress` or `review`, which only Sofia's publishing sets; `github-ticketing.toml`, `[tickets.status]`), then push and `gh pr create` with `Closes #<nr>`. On `blocked`, comment the reason from `## Auto Run Result`.
  - The PR fix round: on an `@claude` comment on a PR, `claude-dev` runs `bmad-build-auto` on the PR's branch with the handoff block from the `<!-- claude-review -->` comment as intent, pushes to that branch and opens no new PR (Dev loop verdict). `claude.yml` allows `gh pr view` if the action's PR context does not already hold the review comment.
  - Remove `triage`, `fixer` and, unless the plan's verification does not run the project's checks, `qa-tester`.
  - `claude.yml` allows `Bash(uv run:*)`, the subagent tool, and `Bash(git diff:*)`, `Bash(git log:*)` and `Bash(git status:*)`. The build and review skills run `git diff` and `git log`, and today's `--allowedTools` lists only `git add`, `git commit` and `git push` (`.github/workflows/claude.yml:75`).
  - Rewrite ADR 0002 (models per run, not per role) and ADR 0003 (BMAD's inner review limit, our outer bounds).
  - Note in ADR 0007 that the `dev:deepseek` pilot must re-check a `bmad-build-auto` run, including its subagent and Skill calls, before the label leaves pilot status (Model tiers verdict). This is not an acceptance criterion here, because it costs API spend.
  - The docs (`docs/agentic/architecture.md`) say that after publishing with Sofia, the tree is pushed to the default branch, because Sofia commits but never pushes (Tickets section).
  - Update `CLAUDE.md`'s workflow per issue to match, including that unclear intent now halts instead of continuing on proposed criteria, and that step 2 "Tests first" becomes "every acceptance criterion has a passing test".
- **Why.** Dev loop verdict: integrate.
- **Acceptance criteria.**
  - `tests/agents.test.mjs` and `workflow-agents.test.mjs` match the new agent set.
  - `workflow-agents.test.mjs` checks that `claude.yml` allows `uv run`, the subagent tool, `git diff`, `git log` and `git status`.
  - `CLAUDE.md` no longer requires a failing test before the code.
  - An issue published from a pushed tree runs as `ticket <nr>`. With the tree missing, the run uses the issue text and the PR says the tree was missing.
  - Paid manual checks, run by the owner, not by the implementing agent:
    - On a test PR, the first review's `@claude` line leads to a new commit on the same branch and no second PR.
    - A sample issue run in a test repository ends with a PR whose branch holds the `bmad-build-auto` plan in `_bmad-output/`, or with a `blocked` comment.
    - Telemetry records the run's cost, and `--max-turns` and the budget defaults are set from that run.
- **Files.** `.claude/agents/*.md`, `.github/workflows/claude.yml`, `CLAUDE.md`, `docs/agentic/adr/0002-model-allocation.md`, `0003-budget-cap-and-loop-limits.md`, `0007-model-agnostic-base-url.md`, `docs/agentic/architecture.md`, tests. Protected paths: a human makes the agent and workflow changes.

### E. Run the CI review on `bmad-code-review`

- **What.**
  - The `review` job runs `bmad-code-review` with `interactive=false` and `fixes=handoff`, on the PR, with the PR's plan file when there is one.
  - It allows `uv run`, the subagent tool, and Write and Edit for the review's own files (temp files, `deferred-work.md`, the plan's `## Code Review` block). They are discarded with the runner; `contents: read` and no push keep the job read-only towards GitHub.
  - `reviewer.md` keeps posting one `<!-- claude-review -->` comment holding the handoff block, the first-review-only `@claude` line, and the CLAUDE.md hard-rule check if the thorough lenses don't cover it.
  - Drop the two v6 skill names.
  - `reviewer.md`'s `tools:` line gains `Agent`, `Skill`, `Write` and `Edit`, matching `--allowedTools`, because `--agent reviewer` makes that line the session's tool set.
  - `reviewer.md`'s text and description stop saying "You never edit files" and "read-only" (`.claude/agents/reviewer.md:3,9`). Instead they say the reviewer edits no project files, and uses Write and Edit only for the review's own files (`_bmad-output/` and temp files). This also holds in session mode, where those writes land in the developer's working tree.
  - `reviewer.md` drops the "was the test written before the code?" check and keeps "a criterion without a test is a finding" (Dev loop, test-first).
  - Re-measure `MAX_COST_USD_REVIEW` and `--max-turns 20` with the thorough lenses.
- **Why.** Review verdict: integrate.
- **Acceptance criteria.**
  - `workflow-agents.test.mjs` checks the new allowed tools, both in `--allowedTools` and in `reviewer.md`'s `tools:` line.
  - `tests/agents.test.mjs` checks that `reviewer.md` no longer says "You never edit files", and that it limits Write and Edit to the review's own files.
  - Paid manual checks, run by the owner on a test PR, not by the implementing agent:
    - The run's execution file shows the lens subagents ran.
    - The job posts exactly one review comment with `decision-needed`/`patch`/`defer` findings and the loop-protection line.
    - The job never pushes a commit.
    - The comment holds every finding the run wrote to files.
- **Files.** `.github/workflows/ci.yml`, `.claude/agents/reviewer.md`, tests, `docs/agentic/architecture.md`. Protected paths: a human makes the agent and workflow changes.

### F. Recommend `bmad-project-context` after spawning

- **What.**
  - `init.mjs`'s closing output and the fork guide recommend running `bmad-project-context` once to adopt the seeded `CLAUDE.md` into an `AGENTS.md` block.
  - Verify that `claude-code-action` loads `@AGENTS.md` imports from `CLAUDE.md` before recommending the reduction to `@AGENTS.md`. Check the action's docs or source first. If only a real run settles it, that run is a paid manual check by the owner.
- **Why.** Project context verdict: integrate.
- **Acceptance criteria.**
  - The `init.mjs` output test checks the line.
  - The verification result is recorded in the register (`docs/agentic/register.md`).
- **Files.** `scripts/init.mjs`, `tests/agentic/init.test.mjs`, `docs/template/fork-guide.md`, `docs/agentic/register.md`.
