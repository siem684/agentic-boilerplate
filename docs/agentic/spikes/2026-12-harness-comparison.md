# Spike: comparable harnesses and harness-engineering guides (December 2026)

Issue #22. All sources were read on 2026-12-01. This spike changes no behaviour. Each candidate rated "adopt" has its own follow-up issue, linked under [Adoption candidates](#adoption-candidates).

## Question
Since 2026, "harness engineering" has become a field with its own guides, starter kits and skills. This template was built without comparing it to them. Are we missing practices that others have shown to work? Are we duplicating something that is now a standard?

## Method
- Each source was fetched and read on 2026-12-01. A summary below only covers what was actually read. Pages that failed or were read only in part are listed under [Not read or read in part](#not-read-or-read-in-part).
- Comparison frame: the six parts from the `harness-engineering` skill in github/awesome-copilot: **Harness = Instructions + Constraints + Feedback + Memory + Evaluation + Governance**. The skill names the six parts but does not define them. This report uses these working definitions:
  - **Instructions:** what the agent is told: instruction files and skills.
  - **Constraints:** what the agent cannot do: permissions, hooks, protected paths, limits.
  - **Feedback:** what tells the agent it is wrong: tests, linters, CI, review.
  - **Memory:** what survives a session or a run.
  - **Evaluation:** how anyone knows whether the harness itself works.
  - **Governance:** who decides, who owns what, and the audit trail.
- **Baseline:** this template at `dd5b795` (master after #32). The BMAD v7 bundle (#28 to #31) was not merged when this was written. Where it changes the picture, this report says so.

## Sources

### Guides and essays

**Addy Osmani, *Agent Harness Engineering*** (2026-04-19). https://addyosmani.com/blog/agent-harness-engineering/
The essay defines a coding agent as model plus harness. The harness is the prompts, tools, context policies, hooks, sandboxes, subagents, feedback loops and recovery paths around the model. Its core practice is a ratchet: every agent mistake becomes a permanent rule or hook. The root instruction file stays short ("every line is competing for attention"), and each line should trace back to a past failure. Feedback comes from hooks that run typecheck, lint and tests after each edit, on the principle "success is silent, failures are verbose". Memory is the filesystem: plan files, offloaded tool output, and hand-off files for a context reset. Harness components encode assumptions about model limits, so they should be removed when models improve. The only measurement given is a Terminal Bench 2.0 comparison: the same model scores differently in different harnesses. The essay gives no method for testing a harness.

**Sanderson Oliveira de Macedo, *What makes a harness a harness*** (arXiv 2606.10106, submitted 2026-06-08). https://arxiv.org/pdf/2606.10106 (also read: https://arxiv.org/abs/2606.10106, https://arxiv.org/html/2606.10106)
The paper is conceptual and reports no benchmarks. It traces "harness" from test harness, through ML evaluation harness, to agent harness. It defines the agent harness as "the runtime engineering layer that wraps one or more language models" and gives four necessary conditions: an agent loop, a tool interface, context management and control mechanisms. It separates the agent harness from the evaluation harness, which measures afterwards. It applies the test to Claude Code, Codex CLI, Aider, Cline, OpenHands and SWE-agent. In the paper's terms, this template is not a harness: Claude Code is the harness, and the template configures it. Guardrails such as tool-call caps, cost limits and blocking destructive commands count as control mechanisms. Only sections 1 to 5 were read verbatim.

**Software Mansion, *Harness engineering*** (Agentic Engineering Guide; modified 2026-06-22). https://agentic-engineering.swmansion.com/becoming-productive/harness-engineering/
A practical guide to five mechanisms: AGENTS.md, skills, MCP, subagents and hooks, with a "when to use what" table. AGENTS.md should hold only crucial, frequently needed hints, written tersely. Anything one `ls` or `cat` away stays out, and so does `/init`-generated boilerplate. As the file grows, content moves to skills or `docs/`, and AGENTS.md becomes a table of contents. Many MCP servers bloat context, and some are better replaced by a CLI or a skill. Hooks do repetitive enforcement, such as formatters, linters and approvals, so the model does not have to remember it. Memory and evaluation are not covered.

**Latent Space, agent harness page** (no date shown; the body says "writing in August 2026"). https://latent.space/reading/agent-harness/
The issue lists this URL as a reading list. It loaded, but it is a wiki-style write-up, "The Agent Harness: From Autonomous Loops to Human Attention", and has no list of readings. Its banner says human editorial review is pending. It traces harnesses from AutoGPT through Claude Code. It argues that permission enforcement must stay outside the model, and that some harness functions (tool use, compaction, coordination) are moving into training. It closes by proposing a "human attention policy", a file analogous to AGENTS.md that tells an agent when to interrupt its operator. It cites Harness-Bench: one model on 106 tasks scored 52.4 to 76.2 depending on the harness. It says nothing about repository-side instruction files.

**Augment, *Harness engineering for AI coding agents*** (Molisha Shah; 2026-04-16, updated 2026-06-29). https://www.augmentcode.com/guides/harness-engineering-ai-coding-agents
The guide argues that prompt instructions give probabilistic compliance, while linters and CI give deterministic enforcement. It orders three layers: constraints, feedback loops, quality gates. Lint messages should carry the fix, not just the violation. Rules files can be scoped to a directory tree and composed hierarchically; the guide notes that OpenAI's repository has 88 AGENTS.md files. It is the only source with harness metrics: task resolution rate, code churn, verification tax, "harness constraint effect" (constrained against unconstrained on the same tasks), defect escape rate and pass@1. Its starting recipe: audit five recent agent PRs, encode three constraints, then measure review time and defect escape before and after. It uses "outer harness" once, for linters and CI gates. The page ends with a pitch for Augment's Cosmos product, which this report does not consider.

### Comparable templates and kits

**Adobe, *AI repo harness guide* and its `harness-setup` skill** (no date shown; author Arne Franken). https://opensource.adobe.com/ai-repo-harness-guide/00-Introduction/
The guide defines a "repository harness" as the repo-local control system that shapes coding agents at engineering time, separate from runtime infrastructure. It notes that "as of 2026, no formal specification exists". It names five control layers: guides, sensors, context and state, tool and permission boundaries, and observability and lifecycle. The core files:
- a root `AGENTS.md` (about 200 lines);
- `INVARIANTS.md` for hard rules;
- optional module-level `AGENTS.md` files with up and down links;
- skills in `.agents/skills/`;
- a `Makefile` as the only command surface.

For Claude Code it adds a `CLAUDE.md` shim that only imports `@AGENTS.md` and `@INVARIANTS.md`, and it symlinks the skills into `.claude/skills/`. It sets a context budget: auto-loaded content at or under 4,000 tokens is a "working heuristic", and above 8,000 is "polluting". `harness-setup` starts and ends with a **Before/After Probe**: the same prompts run before and after the harness work. A companion `harness-inspect` skill has a 10-question health check (monthly) and a scored audit (quarterly). The guide puts state across sessions out of scope.

**HARNESS starter kit** (no version shown; 213 commits, MIT). https://harnessworks.github.io/harness-starter-kit/ (also read: https://github.com/harnessworks/harness-starter-kit)
A prompt-first kit for Claude Code, Codex and Cursor:
- **Adoption:** the user pastes a prompt; the agent clones the kit read-only, inspects the repo and adds "the smallest useful" pieces.
- **Instructions:** `AGENTS.md`.
- **Memory:** records in `docs/decisions/`, `docs/failures/` and `docs/conventions/`.
- **Constraints and feedback:** drift checks and `check_*.py` scripts.
- **Upkeep:** `/harness doctor`, `adopt`, `review`, `update` and `refresh` prompts.
- **Evaluation:** an effectiveness-report template and a `task-outcome.yaml` per task, covering comparable tasks, wrong-file edits, first-pass verification and human rework.

The README itself says Harness Doctor "cannot prove that agents make fewer mistakes", and that its dogfood reports are "not proof of effectiveness improvement". The kit ships no permissions, sandbox or hooks.

**repository-harness** (hoangnb24; 1.3k stars, MIT). Listed as https://awesome.ecosyste.ms/projects/github.com%2Fhoangnb24%2Frepository-harness; read instead at https://github.com/hoangnb24/repository-harness.
"A small repository protocol and a safe updater". An install script adds:
- a 20-line `AGENTS.md` and a `CLAUDE.md` whose only rule is `@AGENTS.md`;
- a repository map in `docs/README.md`;
- plan folders (`docs/plans/active`, `completed`) and `docs/decisions/`;
- templates, including a "harness-improvement" template;
- four skills that run only when invoked by name.

A versioned binary (`scripts/bin/harness status|doctor|update`) updates the files with a three-way merge, backups, and human resolution of conflicts. It says outright that it is not a task tracker, orchestrator or runtime. It installs no validation commands in the target repo. Its `improve-harness` skill requires "baseline-to-rerun evidence" for a harness change.

**`harness-engineering` skill in github/awesome-copilot.** https://raw.githubusercontent.com/github/awesome-copilot/main/skills/harness-engineering/SKILL.md
The source of the six-part equation, though it does not define the parts. When invoked, the skill:
1. inspects the repo;
2. writes repo-specific instructions (`AGENTS.md` or `.github/copilot-instructions.md`, plus file-scoped `.github/instructions/*.instructions.md`);
3. turns high-value rules into narrow checks that run locally and in CI;
4. records failure memory in `docs/failures/*.md`, each naming the regression check that now catches it;
5. adds drift checks for stale guidance, such as docs naming commands that no longer exist;
6. writes an adoption report that says how effectiveness will be measured.

A review mode flags duplicate or conflicting instruction files and high-risk rules that nothing enforces. There is no scoring scale. It names `baskduf/harness-starter-kit` as optional reference material. This report did not check whether that is the same project as the HARNESS starter kit above.

### Neighbouring standards and methods

**AGENTS.md** (stewarded by the Agentic AI Foundation under the Linux Foundation). https://agents.md/ (also read: the Claude Code memory docs, https://code.claude.com/docs/en/memory)
A plain Markdown "README for agents" with no required fields, supported by more than twenty tools. In a monorepo each package can have its own file, and "the closest AGENTS.md to the edited file wins". The Claude Code docs, as read on 2026-12-01, say:
- Claude Code 2.1.277 and later reads `AGENTS.md` itself, but only when no `CLAUDE.md` applies.
- A `/config` setting, `claude-md-and-agents-md`, reads both.
- A `CLAUDE.md` can import the file with `@AGENTS.md`.
- Imports "don't reduce its context cost": the imported file loads with the file that imports it.
- Subdirectory `CLAUDE.md` and `AGENTS.md` files load only when Claude reads, writes or edits a file in that directory. `.claude/rules/` files with a `paths` filter load the same way.
- Files should stay "under 200 lines".

The Adobe guide's claim that Claude Code does not read AGENTS.md natively is outdated for current Claude Code versions.

**GitHub Spec Kit** (docs updated 2026-11-04). https://github.com/github/spec-kit (also read: https://github.github.com/spec-kit/, `spec-driven.md`)
An MIT toolkit for spec-driven development. `specify init --integration <agent>` installs per-agent commands (`/speckit-constitution`, `-specify`, `-plan`, `-tasks`, `-implement`, `-converge`) for 41 agent integrations. Its files:
- `memory/constitution.md`;
- `specs/<feature>/spec.md`, `plan.md` and `tasks.md`.

The constitution is enforced in the prompt, not mechanically: plan-phase gates must be passed or justified, and `/speckit.analyze` checks artifacts against it. Spec Kit fills the same roles as BMAD (spec, plan, tasks, implement), so a project would have to pick one as the source of truth.

## Comparison

Each cell rates how far the kit covers that part: covered, partial or missing. The rating is about what the kit ships into a repository. Practices a kit only recommends in prose count as partial.

| Part | This template | Adobe guide + `harness-setup` | HARNESS starter kit | repository-harness | awesome-copilot skill |
|---|---|---|---|---|---|
| Instructions | **covered**: `CLAUDE.md` (about 600 tokens), BMAD skills, ADRs; the `AGENTS.md` block via `bmad-project-context` | **covered**: `AGENTS.md`, `INVARIANTS.md`, module `AGENTS.md`, skills | **covered**: `AGENTS.md`, minimal and repo-specific | **covered**: 20-line `AGENTS.md`, `CLAUDE.md` shim, docs map | **covered**: always-on and file-scoped instruction files |
| Constraints | **covered**: deny rules, `protect-paths` hook, `--allowedTools`, turn and time limits ([ADR 0003](../adr/0003-budget-cap-and-loop-limits.md), [0004](../adr/0004-protected-paths.md)) | **partial**: `INVARIANTS.md`, Makefile as the only commands (enforcement "soft"), no permissions shipped | **partial**: lint, CI gates, drift checks; no permissions or hooks | **missing**: no permissions, hooks or checks; skills run only on request | **partial**: rules turned into checks; no permissions or hooks |
| Feedback | **covered**: a test per acceptance criterion, self-check, CI `check`, a review job with one fix round | **covered**: tests, linters, policy checks, CI on `make check` | **covered**: `check_*.py`, CI | **partial**: a pre-merge script for its own repo; none installed in the target | **covered**: local checks also run in CI |
| Memory | **partial**: ADRs, the ticket tree in `_bmad-output/`, the graphify graph, BMAD pitfalls; no route from a mistake to a lasting record | **partial**: CHANGELOG and git; cross-session state out of scope | **covered**: decisions, failures, conventions | **partial**: active and completed plans, decisions | **covered**: failure notes tied to a regression check, decisions |
| Evaluation | **partial**: telemetry, `report.mjs`, the [register](../register.md), one-off spikes; no repeatable eval | **covered**: Before/After Probe, health check, scored audit | **partial**: doctor, effectiveness and task-outcome templates; "not proof" by its own account | **partial**: baseline-to-rerun evidence for harness changes | **partial**: drift checks, an adoption report with a measurement plan |
| Governance | **covered**: a human merges, `CODEOWNERS`, protected paths, ADRs, the register | **partial**: ADRs, human-only `CONTRIBUTING.md`, lifecycle phases | **partial**: no delete or overwrite without approval, adoption report | **partial**: decision records, human conflict resolution | **partial**: review mode, manual review points |

**Where we are ahead.** No kit ships constraints that bind the agent at run time: permissions, hooks, protected paths, turn and cost limits. None ships a CI pipeline from issue to PR, with a human merge and an owner for the guardrail files. The kits shape what the agent reads; this template also bounds what it can do. That matches the two-layer view in Augment and the Latent Space page: instructions are probabilistic, permissions must sit outside the model.

**Where we are behind.** Two parts:
- **Evaluation.** Adobe, the starter kit, repository-harness and Augment each have a way to compare a harness before and after a change. Ours is a register of owner statements and one-off spikes.
- **Memory.** The starter kit and the awesome-copilot skill give every agent mistake a place to go: a failure note tied to a check. Osmani calls this the ratchet. BMAD's `bmad-project-context` can record pitfalls, but the template does not say when a mistake should become a pitfall, a test, a hook or an ADR.

**Per source: what they do that we don't, and the reverse.**

| Source | They do, we don't | We do, they don't | Adopt? |
|---|---|---|---|
| Osmani | Post-edit hooks for lint and tests; the ratchet as an explicit rule | CI loop, human merge, cost limits | Ratchet: yes (candidate 3). Post-edit hook: consider (candidate 4). |
| arXiv paper | A precise definition (loop, tools, context, control) | Not applicable: the paper is about runtimes | No; it settles the naming question (see below). |
| Software Mansion | Hooks for repetitive enforcement; AGENTS.md as a table of contents | Everything in the CI pipeline | Already aligned: `CLAUDE.md` is 37 lines and points to `docs/`. |
| Latent Space page | An "attention policy" for when to interrupt | Already have one in effect: `bmad-build-auto` never asks and ends as `blocked` | No. |
| Augment | Harness metrics, remediation text in lint messages, nested rules files | Permissions and hooks, human merge | Metrics: yes, inside candidate 1. Nested rules: yes, documented (candidate 3). |
| Adobe | Before/After Probe, context budget, module `AGENTS.md`, `INVARIANTS.md`, Makefile | Runtime constraints, CI agents, telemetry | Probe: candidate 1. Budget: candidate 2. Module files: candidate 3. `INVARIANTS.md` and Makefile: no (rejected candidate 8). |
| HARNESS starter kit | Failure records, task-outcome records, drift checks | Constraints, CI, governance | Failure route: candidate 3. Task outcomes: inside candidate 1. Drift: consider (candidate 5). |
| repository-harness | Safe three-way updater, baseline-to-rerun rule | Checks, constraints | Updater: we already have `sync.mjs` with layers. Baseline rule: inside candidate 1. |
| awesome-copilot skill | Failure notes tied to checks, drift checks, review for duplicate instruction files | Runtime constraints, CI agents | Candidates 3 and 5. |
| AGENTS.md | One instruction file across tools; nearest file wins | n/a | Already covered by `bmad-project-context` (#32); see the questions below. |
| Spec Kit | A constitution and spec-driven planning for 41 agents | BMAD covers the same roles and runs headless in CI | No (rejected candidate 7). |

## Adoption candidates

Ranked by expected benefit for cost. "Tokens" means context tokens added to every request, the cost [ADR 0011](../adr/0011-lean-per-project-settings.md) tries to keep down.

| # | Candidate | Rating | Expected benefit | Cost | ADR |
|---|---|---|---|---|---|
| 1 | **A repeatable harness eval.** A small, fixed set of solved issues is replayed from their base commits before and after a harness change. Each run is scored on the project's self-check, the merged PR's tests as oracle, cost and turns. This builds on the method of the [advisor spike](2026-11-advisor-spike.md) and on Adobe's Before/After Probe. | adopt ([#37](https://github.com/siem684/agentic-boilerplate/issues/37)) | Moves register rows from "owner's statement" to measured, and gives every guardrail or model change a before-and-after number. This is the gap every comparable kit names. | 0 tokens per request. Money per eval run: the advisor spike spent $9.92 in total. A script plus a documented procedure. | New ADR (the next free number). Touches [ADR 0002](../adr/0002-model-allocation.md) and [0003](../adr/0003-budget-cap-and-loop-limits.md) where they say "re-measure". |
| 2 | **A context budget in `check.mjs`.** Report the size of the always-loaded instructions: `CLAUDE.md` plus what it imports, such as `AGENTS.md`. Warn above a threshold: 200 lines per file (Claude Code docs) or about 4,000 tokens in total (Adobe's heuristic). Warn only, never fail. | adopt ([#38](https://github.com/siem684/agentic-boilerplate/issues/38)) | Keeps the lean-settings gain from being eaten by an `AGENTS.md` that grows with pitfalls, unnoticed. | 0 tokens. A few lines in a read-only script plus a test. | Extends [ADR 0011](../adr/0011-lean-per-project-settings.md). |
| 3 | **"Where a lesson goes", documented.** When an agent gets something wrong, the fix goes, in order of preference: to a test or check, to a hook or deny rule (owner only, [ADR 0004](../adr/0004-protected-paths.md)), to a pitfall through `bmad-project-context`, to a nested `AGENTS.md` for a rule that only holds in one directory, or to an ADR. Includes when to delete a rule once models improve (Osmani). | adopt ([#39](https://github.com/siem684/agentic-boilerplate/issues/39)) | Gives the Memory part a route without new machinery. It uses BMAD's pitfalls (BMAD wins on overlap) and Claude Code's on-demand loading of nested files. | Docs only. Each pitfall costs roughly 20 to 40 tokens on every request; a nested file costs 0 until a file in its directory is touched. | None new; references ADR 0004. |
| 4 | **A post-edit check hook** that runs a fast lint or typecheck after each edit, silent on success. | consider | Catches errors a turn earlier (Osmani, Software Mansion, Augment). | 0 tokens on success, the failure output on failure. Needs a fast check command per project, which the template does not have: `CHECK_COMMANDS` may run a full browser suite. Lives in `.claude/settings.json`, a protected path. | New ADR; edits only the owner may make. Measure with candidate 1 first. |
| 5 | **An instruction drift check:** every command named in `CLAUDE.md` or `AGENTS.md` exists in the project. | consider | Stops stale instructions in spawned projects. The template's own docs already have drift tests (`tests/agentic/docs-agentic.test.mjs`). | 0 tokens. Parsing free text for commands is brittle. | Could join candidate 2 in `check.mjs`. |
| 6 | **Ship an `AGENTS.md` in the template.** | reject | Duplicates `bmad-project-context`, which writes and verifies the block (#32). BMAD wins on overlap. | Two loaded instruction files would double their tokens, which BMAD itself forbids. | — |
| 7 | **Add Spec Kit next to BMAD.** | reject | Two planners would mean two sources of truth for spec, plan and tasks. | Extra commands and skills in context. | Would contradict the BMAD-first rule. |
| 8 | **`INVARIANTS.md` and a Makefile as the only commands** (Adobe). | reject | `CLAUDE.md`'s hard rules and the `CHECK_COMMANDS` placeholder already do this. The Adobe guide itself warns that some runtimes drop `INVARIANTS.md`. | One more always-loaded file. | — |

## Questions

**Should the template ship an `AGENTS.md`, with `CLAUDE.md` importing it, so other agents read the same rules? What would that do to ADR 0011?**
No new file from the template; spawned projects already get this through BMAD. Since #32, the README and `init.mjs` tell a new project to run `bmad-project-context` once. That skill moves the seeded `CLAUDE.md` into a verified block in `AGENTS.md` and proposes reducing `CLAUDE.md` to `@AGENTS.md`. That is the same shim the Adobe guide and repository-harness use. For ADR 0011 the effect is neutral as long as an instruction lives in only one loaded file. Imports load in full, so moving text from `CLAUDE.md` to `AGENTS.md` costs the same number of tokens. Duplicating it would double them, and BMAD's skill forbids that. Two caveats:
- Current Claude Code reads `AGENTS.md` itself only when no `CLAUDE.md` exists. A project must therefore keep the import, or delete `CLAUDE.md` altogether.
- Growth from pitfalls is the real token risk. Candidate 2 makes it visible.

**Do other harnesses use module-level instruction files, and would they suit spawned projects?**
Yes. Adobe has module `AGENTS.md` files with up and down links. Augment notes 88 `AGENTS.md` files in OpenAI's repository. The AGENTS.md convention says "the closest file wins". They suit spawned projects with distinct areas, at no cost at launch: Claude Code loads a nested `CLAUDE.md` or `AGENTS.md` only when a file in that directory is read or edited. The template should document them, not ship them, because they are project content (candidate 3). Path-scoped `.claude/rules/` work the same way, but `.claude/` is a protected path, so agents cannot write them there ([ADR 0004](../adr/0004-protected-paths.md)).

**How do others measure whether a harness works?**
Five ways turned up:
- a before-and-after run of fixed prompts (Adobe's probe);
- per-task outcome records: wrong-file edits, first-pass verification, rework (starter kit);
- a baseline-to-rerun rule for harness changes (repository-harness);
- metrics such as defect escape rate and "harness constraint effect" (Augment);
- public benchmarks comparing harnesses on one model (Terminal Bench and Harness-Bench, cited by Osmani and Latent Space).

None of the kits claims its evaluation proves fewer mistakes; the starter kit says it does not. The workable part for this template is the replay of solved issues it has already done once, by hand, in the advisor spike. Candidate 1 makes that repeatable.

**Is there a common pattern for memory across sessions and CI runs that we lack?**
The common pattern is plain files committed to the repository: decisions, failure notes, plans, and hand-off files for a context reset. No source has memory specific to CI. We already have decisions (ADRs), plans (the ticket tree and each run's plan in `_bmad-output/`) and BMAD pitfalls. What we lack is the route from a mistake to one of those records, especially the step that turns a failure note into a check. That is candidate 3. Feeding CI lessons back on their own, such as a blocked reason or a review finding becoming a pitfall, stays open. No source does it, and it would let an agent write to always-loaded instructions without a human.

**Should the README and description use "repo harness" as the category name?**
Left open: this is the owner's decision about how the project presents itself. The evidence:
- "Repository harness" is used by Adobe and repository-harness.
- Augment uses "outer harness" once.
- Osmani and Software Mansion say only "harness".
- The arXiv paper defines "harness" as the runtime, which here is Claude Code.

So "repo harness" is understood but not settled; Adobe says no formal specification exists. If it is used, "a repo harness for Claude Code" names both layers correctly. The README's description lines currently carry the owner's uncommitted edits, so this spike does not touch them.

## Not read or read in part

- **awesome.ecosyste.ms page for repository-harness:** HTTP 403, refused. The GitHub repository was read instead. Its `docs/WORKFLOW.md`, skill files and workflows were not read.
- **arXiv 2606.10106:** the PDF loaded but could not be read as text here. The HTML version was read verbatim through section 5 only; sections 6 to 8 and the references were not read, and nothing here relies on them.
- **Latent Space:** the URL loaded but is not the reading list the issue describes. Whatever the issue meant to cite is not summarised here.
- **Adobe guide:** chapters 01, 05, 07 and 08, the `harness-inspect` skill and the changelog were not read. The health-check and audit details come from the chapters that were read.
- **HARNESS starter kit:** its `docs/` (including `evaluation.md`) and subdirectories were not opened. The summary rests on the site and the README.
- **Spec Kit:** the installation, integrations and workflow pages were not read, so whether it runs headless in CI is not known.
- **Claude Code memory docs:** the last fifth of the page came back summarised, not verbatim. Which file is read when, the import rules and the subdirectory loading rules are from the verbatim part; the 2.1.277 version number may come from the summarised part.
