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
- `trim-skills.mjs` keeps the BMAD skills in CI, which is right because they are installed to be used. It keeps them because v7 installs them as links, which the script skips ([trim-skills.mjs:27](../../../scripts/trim-skills.mjs)). It should log that it found BMAD installed.
- `vendor.json` detection must recognise both a v6 and a v7 install and report which version is installed.

## Template parts

## Guardrails

## v6 references

Every template file that names a v6 path, v6 skill or the v6 pin, with what it becomes under v7. Source: a search for `_bmad`, `bmad-*`, `epics.md`, `sprint-status`, `stories.yaml` and `6.12` across the tracked files (59 hits in 25 files). Paths that stay the same in v7 are marked *unchanged*: `_bmad/`, `_bmad/custom/` and the output folder `_bmad-output/` all still exist. The output folder is the default of `core.output_folder` ([_bmad/config.toml](../../../_bmad/config.toml)).

What v7 changes in the layout:

- Skills are installed into `.agents/skills/<name>/` and linked from `.claude/skills/<name>`. Who installed what is recorded in `skills-lock.json` at the root.
- `_bmad/_config/` (with `manifest.yaml`) is gone. In v7 a v6 project is recognised by that folder (*release notes*, Breaking), and `migrate_v6.py` lists `_config/manifest.yaml` as a v6 leftover to remove (`.agents/skills/bmad/scripts/migrate_v6.py:75`). The installed version is now `version` in the `[bmod]` table of each module record, for example `.agents/skills/bmod-method/bmod.toml` (`version = "7.0.0"`).
- `bmad-help` is renamed `bmad` (*release notes*, Breaking).
- v7 has no `epics.md`, `sprint-status.yaml` or `stories.yaml`. The template names none of these, so nothing changes for them.
- The npm package `bmad-method` has no v7 yet: `npm view bmad-method dist-tags` shows `latest: 6.12.4` on 2026-11-29. v7 installs with `npx skills add bmad-code-org/BMAD-METHOD/skills/<module> --skill '*'` (or with the `bmad-installer` wrapper once it is published). It is pinned through a tag ref recorded in `skills-lock.json` (`.agents/skills/bmad/scripts/setup.py:1817-1830`).

| File | What it names | v7 equivalent |
|---|---|---|
| `vendor.json` | pin `6.12.0`, npm package `bmad-method`, install `npx bmad-method@6.12.0 install`, detect `_bmad/_config/manifest.yaml` | Pin `7.0.0` with source GitHub `bmad-code-org/BMAD-METHOD` and install `npx skills add bmad-code-org/BMAD-METHOD/skills/core-tools#v7.0.0 --skill '*'` then `.../skills/method#v7.0.0`. Detect: `.agents/skills/bmod-method/bmod.toml`, pattern `version = "(…)"`; also recognise a v6 install by `_bmad/_config/manifest.yaml` (owner decision). See "BMAD pin and prerequisites". |
| `layers.json` | `vendored`: `_bmad/**`, `.claude/skills/bmad-*/**`; `project`: `_bmad/custom/**`, `_bmad-output/**` | `_bmad/**`, `_bmad/custom/**` and `_bmad-output/**` unchanged. `vendored` gains `.agents/skills/bmad*/**`, `.agents/skills/bmod-*/**`, `.claude/skills/bmod-*/**` and `skills-lock.json`. |
| `.claude/settings.json` | deny Edit/Write on `_bmad/**` and `_bmad-output/**` | `_bmad/**` unchanged. `_bmad-output/**` must change, because v7 build skills write there (see "Guardrails"). |
| `.claude/hooks/protect-paths.mjs` | `_bmad/`, `_bmad-output/` (lines 9, 10, 18) | As `settings.json`. |
| `.claude/agents/claude-dev.md` | `bmad-agent-dev`, `bmad-build` | Same names in v7. The verdict in "Template parts" decides what the agent becomes. |
| `.claude/agents/qa-tester.md` | `bmad-qa-generate-e2e-tests` | Same name in v7. |
| `.claude/agents/reviewer.md` | `_bmad/`, `bmad-code-review`, `bmad-review-adversarial-general`, `bmad-review-edge-case-hunter` | `bmad-code-review` same name. The other two are lenses of `bmad-review` in v7. `_bmad/` check unchanged. |
| `.github/workflows/ci.yml`, `claude.yml` | `trim-skills.mjs` keep list `bmad-agent-dev bmad-build bmad-qa-generate-e2e-tests bmad-code-review` | Same names in v7. The list must also keep what those skills load: `bmad` (core tools), `bmod-core-tools`, `bmod-method`, and `bmad-build-auto`/`bmad-review` where the verdicts use them. With v7's links, `trim-skills` currently keeps everything anyway (owner decision above). |
| `scripts/commands.json` | example `trim-skills.mjs bmad-agent-dev bmad-code-review` | Unchanged (an example only). |
| `CLAUDE.md` | `_bmad/`, `_bmad-output/` as protected paths | Follows the `_bmad-output/` guardrail verdict. |
| `README.md` | protected paths (line 16), the layers table (`_bmad/`, `_bmad/custom`, lines 113-114) | Follows the guardrail verdict. The layers table adds `.agents/skills`. |
| `CONTRIBUTING.md` | protected paths (line 22) | Follows the guardrail verdict. |
| `docs/agentic/architecture.md` | the four BMAD skills (line 65), protected paths (73), layers table (82-83) | Skill names unchanged. Protected paths and layers as above. |
| `docs/agentic/adr/0004-protected-paths.md` | `_bmad/`, `_bmad-output/` | Needs a new ADR or an amendment for the `_bmad-output/` change and the accepted unprotected `.agents/`. |
| `docs/agentic/decisions.md`, `security-model.md` | `_bmad/`, `_bmad-output/` | Follows the guardrail verdict. |
| `docs/agentic/adr/0006-knowledge-graph.md` | `_bmad*` (graphify ignore) | Add `.agents/`, so graphify does not index the 3.3 MB of skills. |
| `docs/agentic/vendoring.md` | customisations in `_bmad/custom` | Unchanged. Install text changes with `vendor.json`. |
| `tests/agentic/protect-paths.test.mjs` | `_bmad/core.md`, `_bmad-output/plan.md` as blocked | Follows the guardrail verdict. |
| `tests/agentic/staleness.test.mjs` | npm `bmad-method` `6.12.x` fixtures | Follows the new `vendor.json` source (GitHub tags instead of npm). `scripts/staleness.mjs` checks pins against npm and PyPI only (line 10), so it needs a GitHub-tags source for BMAD. |
| `tests/agentic/trim-skills.test.mjs` | `bmad-build` as a fixture skill | Unchanged. Add a case for a linked skill folder (the v7 layout). |
| `tests/agentic/layers-match.test.mjs` | `bmad-help` as a fixture name | Unchanged (it tests glob matching). It could be renamed `bmad` for clarity. |
| `docs/superpowers/specs/2026-11-23-boilerplate-design.md`, `2026-11-24-documentation-pass-design.md` | `_bmad/`, `_bmad/custom` | History; leave as is. |

## BMAD pin and prerequisites

## Notes for #23 and #10

## Follow-up issues
