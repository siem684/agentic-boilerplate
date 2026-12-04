# Proven and not proven

What has been used for real, what is only prescribed, and where help is wanted. The statuses are the template owner's statements, recorded as given. This page invents no numbers: where a figure or an evidence trail is not in the repository, it says "not recorded". The reasoning behind each decision is in [decisions](decisions.md).

"Proven" here is a weak word on purpose: it means used in other projects, according to the owner. Which projects, for how long and with what results is not recorded, and nothing has been measured. Reports with numbers are how this page gets stronger (see `CONTRIBUTING.md` in the template repository).

How to read the groups: **proven** means used in other projects; **prescribed, not exercised** means the setup says what to do but it has not been tried; **open for improvement** means it works but nobody claims it is optimal; **built here, tested here only** means covered by this template's own tests and not yet run on a real spawned project; **not adopted yet** means an idea that was assessed and left out for now.

## Proven (used in other projects)

| Component | Claim | Evidence |
|---|---|---|
| Agents | The earlier agent setup (a dev orchestrator with triage, test and fix subagents) is used in other projects. Since #30 the dev run is BMAD's `bmad-build-auto` behind a thin `claude-dev`, which is not exercised yet. | The owner's statement that they were used in other projects. Whether this covered each of the earlier five agent files, including `reviewer`, is not recorded. |
| Telemetry | Per-run cost and usage are recorded and visible. | The owner's statement, reviewed and confirmed by the owner on 2026-11-24. Budget caps are counted here as part of telemetry and guardrails. They alert after a run and do not stop spending ([ADR 0003](adr/0003-budget-cap-and-loop-limits.md)). |
| Guardrails | Protected paths, deny rules, the hook and the human merge keep agents inside their lane ([ADR 0004](adr/0004-protected-paths.md)). | The owner's statement. The limits are in the [security model](security-model.md). |
| ADR checking | Reviews check changes against the project's decisions in `docs/adr/`. | The owner's statement. |

## Prescribed, not exercised

| Component | Claim | Evidence | How to help |
|---|---|---|---|
| Model allocation | One model per run: `DEV_MODEL` (Opus) for the dev run and its BMAD subagents, `REVIEW_MODEL` (Sonnet) for the CI review ([ADR 0002](adr/0002-model-allocation.md)). | Not exercised. The models are set in the agent files; the inference choices are not tuned. | Report a run with a different allocation: what ran, on what, and the cost from `node scripts/report.mjs`. |
| One review standard for CI and sessions | The CI review job runs the `reviewer` agent, so a person and CI are judged by the same rules; CI runs a lighter mode on `REVIEW_MODEL` ([ADR 0002](adr/0002-model-allocation.md)). | Not exercised in CI. That `--model` overrides the agent's model was checked locally with Claude Code 2.1.318, not in the action's bundled version. | Run a review on a PR from a `claude/` branch and report the model in the telemetry, the cost, and whether the comment has the expected form. |
| Rules in `AGENTS.md` reach CI | After `bmad-project-context` reduces `CLAUDE.md` to `@AGENTS.md`, the CI agents still read the rules through the import. | Checked on 2026-12-01 against the docs and the source, not in a run. At the pinned `claude-code-action` commit, the action loads the `project` setting source unless `--setting-sources` overrides it, and our workflows don't override it. On PR events it restores both `CLAUDE.md` and `AGENTS.md` from the base branch, so the import resolves. Per the Claude Code memory docs, only imports that resolve outside the working directory need approval, so a root `@AGENTS.md` loads without a prompt. | After the reduction, run the dev or review job once and report whether the agent followed a rule that is only in `AGENTS.md`. |
| Non-Claude models via a base URL | The label `dev:deepseek` runs the dev session on another model ([ADR 0007](adr/0007-model-agnostic-base-url.md)). | Pilot. Whether the action honours `ANTHROPIC_BASE_URL` set through `env:` is unverified. | Run it once and report the outcome, including a failure. If it does not work, the ADR names the fallback to try. |

## Open for improvement

| Component | Claim | Evidence | How to help |
|---|---|---|---|
| Loops between dev, test, review and fix | The limits keep a run bounded: BMAD's review rounds inside a `bmad-build-auto` run, 1 automated review round across runs, turn and time limits ([ADR 0003](adr/0003-budget-cap-and-loop-limits.md)). | Not exercised with `bmad-build-auto`: the turn, time and cost defaults were set for the earlier loop and are re-measured from its first runs. | Run a different loop on a real issue and report the quality of the result and the cost. |
| Context and cost management | The knowledge graph and selective reading cut the context an agent spends on exploration ([ADR 0006](adr/0006-knowledge-graph.md)). | It helps; it is not known to be optimal, and no comparison with other approaches is recorded. | Compare token cost on the same issue with and without the graph, or with another approach. |

## Built here, tested here only

`init`, `check`, `vendor`, `staleness`, `sync`, `release`, `run`, `report` and `lean` are scripts built in this template. They are covered by this repository's tests, including a test that spawns a throwaway project, and have not yet been run on a real spawned project. `release` exists only in the template repository. The decisions about versioning, which template files a spawned project keeps and why staleness is checked on request are ADRs 0008 to 0010, also in the template repository. This group is the template author's addition to the owner's statement; the owner reviewed and confirmed it on 2026-11-24.

| Component | Claim | Evidence |
|---|---|---|
| `init`, `check` | Fill in a new project and report what is missing. | Unit tests and the throwaway-spawn test. |
| `vendor`, `staleness` | Pin and verify vendored tools; report what is behind. | Unit tests, with stub servers for the network. |
| `sync` | Bring a spawned project's agentic layer up to a release as a normal PR. | Unit and integration tests. |
| `release`, `run`, `report` | Tag a release; list the commands; summarise telemetry. | Unit tests. |
| `lean` | Turn off, per project and per item, what a developer's own setup loads ([ADR 0011](adr/0011-lean-per-project-settings.md)). | Unit tests, and one run by the owner in a spawned scratch project: about 17.4k fewer input tokens per request on the owner's setup. |
| Security checks | A secret scan in CI, the security rules and a review job without write access to contents ([ADR 0012](adr/0012-security-posture.md), [ADR 0013](adr/0013-actions-pinned-by-sha.md), [ADR 0014](adr/0014-security-checks-and-dependencies.md)). | Tests on the files' content. Neither the scan job nor the token's lower permission has run in CI. |

## Not adopted yet

Ideas from the [harness comparison spike](spikes/2026-12-harness-comparison.md) (December 2026), left out to keep the template's first versions lean. Contributors are welcome to pick one up in the template repository: comment on its issue, or open an issue first if it has none. The spike has the expected benefit and cost of each, and the ideas it rejected.

| Candidate | Spike rating | Issue |
|---|---|---|
| A repeatable harness eval: replay solved issues before and after a harness change. | adopt | [#37](https://github.com/siem684/agentic-boilerplate/issues/37) |
| A warning in `check.mjs` when the always-loaded instructions grow past a context budget. | adopt | [#38](https://github.com/siem684/agentic-boilerplate/issues/38) |
| A documented route for where an agent's lesson goes: test, hook, pitfall, nested `AGENTS.md` or ADR. | adopt | [#39](https://github.com/siem684/agentic-boilerplate/issues/39) |
| A post-edit hook that runs a fast lint or typecheck. It touches a protected path. | consider | none yet |
| A drift check: every command named in `CLAUDE.md` or `AGENTS.md` exists in the project. | consider | none yet |
