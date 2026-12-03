# 0002. Model allocation

- Status: accepted. Rewritten for BMAD v7 (#30): models are set per run, not per role.

## Decision
| Run | Model |
| --- | --- |
| `claude.yml`: `claude-dev`, the `bmad-build-auto` run it starts, and that run's subagents | `claude-opus-5-5`, from repository variable `DEV_MODEL`, passed as `--model` |
| CI `review` job: the `reviewer` agent, `bmad-code-review` and its lens subagents | `claude-sonnet-5-5`, from repository variable `REVIEW_MODEL`, passed as `--model` |
| `reviewer` started by a person | `claude-opus-5-5`, the `model:` in the agent file |

Inside a run, BMAD's skills and the subagents they start run on the session's model. BMAD v7 names model tiers in its `core.models` config, but no skill the template uses reads them yet. If the template ever picks a model per tier or per issue, it reads `core.models` (with `_bmad/scripts/resolve_config.py --resolve-models`) instead of a config of its own.

## Consequences
- The default model is changed through the variable, not through a workflow edit. Agents cannot change a repository variable, while they can edit `_bmad/config.toml` (ADR 0015), so the model stays a workflow setting.
- The `model:` in an agent file is a default. A `--model` flag overrides it, and the CI review job relies on that to run the `reviewer` agent on Sonnet. Checked locally with Claude Code 2.1.318 on 2026-11-24 (`--agent reviewer --model claude-haiku-5-5` billed only Haiku; without the flag the agent ran on its own model). Not yet checked in the action's bundled Claude Code: read the model in the first CI run's telemetry.
- One model per run means a build's planning, implementation and review lenses all run on `DEV_MODEL`. The old split (Haiku for triage, Sonnet for tests) is gone with those agents.
- Telemetry reports cost per model.
- Model IDs are pinned in agent frontmatter and workflow defaults; `node scripts/staleness.mjs` cannot check them (there is no key-free way to ask which models are current), so it prints a reminder to revisit them, and the changelog flags changes.

## Alternatives
- **A model per role (the first version of this ADR):** Opus for `claude-dev` and `fixer`, Sonnet for `qa-tester`, Haiku for `triage`. Dropped with those agents: `bmad-build-auto` replaces them, and its subagents inherit the session's model.
- **Models from BMAD's `core.models` tiers:** not now. No skill the template uses reads them, a tier entry holds no provider or secret (the `dev:deepseek` pilot needs both, ADR 0007), and agents can edit `_bmad/config.toml`.
