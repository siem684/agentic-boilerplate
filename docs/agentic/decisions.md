# Decisions

One row per decision record in [adr/](adr/): what was chosen, what was rejected, and how well it has been tested (the groups of the [register](register.md)). The ADRs hold the reasoning; this page points to them and does not repeat them. Your project's own decisions go in `docs/adr/`.

The status column is the register's group, not the `Status:` line inside each ADR (which says whether the decision is accepted). Statuses are the register's: **proven** means used in other projects, according to the owner of the template. Where an ADR has no record of the alternatives, the table says "not recorded" and does not guess.

| Decision | Alternatives rejected | Status | ADR |
|---|---|---|---|
| All agent work runs on claude-code-action; agents live in `.claude/agents/`. | A Copilot agent template; a custom runner. | Proven (agents). | [0001](adr/0001-runtime-claude-code-action.md) |
| One model per run: `DEV_MODEL` (default Opus) for the dev run and the subagents BMAD starts in it, `REVIEW_MODEL` (default Sonnet) for the CI review; both are repository variables. | A model per role (Opus, Sonnet, Haiku for the earlier subagents); BMAD's `core.models` tiers. | Prescribed, not exercised: the allocation is set, the inference choices are not tuned. | [0002](adr/0002-model-allocation.md) |
| Turn and time limits on every job, a cost alert after each run, BMAD's review limit inside a run, and 1 automated review round across runs. | A hard cost stop (the cost is known only after the run); the template's own 2-round fix loop. Other limits: not recorded. | Proven as far as telemetry and guardrails go; optimising the loops is open. | [0003](adr/0003-budget-cap-and-loop-limits.md) |
| Agents cannot edit `.claude/` or `.github/workflows/`; enforced by deny rules and a hook; `CODEOWNERS`; a human merges. | Deny rules alone or the hook alone: not chosen, why one was not enough is not recorded. Protecting `scripts/` and branch protection: see the ADR's known gaps. | Proven (guardrails). | [0004](adr/0004-protected-paths.md) |
| No real personal data anywhere; test data is fictional. | Not recorded. | Proven (owner: good practice). | [0005](adr/0005-no-personal-data.md) |
| `graphify-out/` is committed and agents read its report first. | Not recorded. | Open for improvement: it helps, and it is not known to be optimal. | [0006](adr/0006-knowledge-graph.md) |
| Claude by default; the label `dev:deepseek` switches the dev session to another model through a base URL, with a separate key and no fallback. | Bedrock, Vertex or Foundry (Claude models only); a headless `claude -p` step (kept as the fallback); falling back to the Anthropic key (rejected). | Pilot: whether the action honours the setting is unverified. | [0007](adr/0007-model-agnostic-base-url.md) |
| Each developer chooses per item which of their plugins, connectors, MCP servers, skills and built-in tools load in a project, from recommendations; the choices go into their own `.claude/settings.local.json`. | A fixed baseline file; an automatic script without per-item choice; a launch wrapper that drops the developer's own settings. | Built here, tested here only. | [0011](adr/0011-lean-per-project-settings.md) |
| Agents may write `_bmad/` and `_bmad-output/`, because BMAD v7's skills work there; `.agents/` stays unprotected; `CODEOWNERS` names `AGENTS.md`, `_bmad/config.toml` and `_bmad/custom/`. | Opening only BMAD's config, customisations and output folder; keeping both folders protected; protecting `.agents/`. | Built here, tested here only. | [0015](adr/0015-bmad-folders-unprotected.md) |

## Choices without an ADR

These have no decision record. Each has a one-line reason taken from the repository. If one of them needs more than that, it should become an ADR in `docs/agentic/adr/`.

- **GitHub Actions are pinned by commit SHA**, with the version in a comment. A moved tag cannot change what runs, and `node scripts/staleness.mjs` reads the comment to tell you when a pin is behind. Alternatives considered: not recorded.
- **`claude-dev` is a thin wrapper around `bmad-build-auto`.** Where BMAD and the template overlap, BMAD wins: `bmad-build-auto` plans, implements, verifies and reviews, and `claude-dev` only picks its intent, pushes, opens the PR or comments ([architecture](architecture.md)).
- **CI trims skills but keeps BMAD's.** Every installed skill costs a line of context on every run, so `scripts/trim-skills.mjs` removes skills off its keep list for the job. BMAD's skills (`bmad`, `bmad-*`, `bmod-*`) always stay, because they need each other to resolve.
- **The harness comparison's candidates are not adopted yet**, to keep the template's first versions lean. They are listed in the [register](register.md#not-adopted-yet) for contributors to pick up.
- **No scheduled workflows.** Staleness is checked when someone asks. Reasoning: a start-of-session message or a weekly issue is noise, and a schedule would add a file in a protected path. The decision record is ADR 0010, which lives in the template repository (`docs/template/adr/`), together with ADRs 0008 (versioning and release) and 0009 (which files a spawned project keeps). Those three are about the template itself and are not copied into spawned projects.
