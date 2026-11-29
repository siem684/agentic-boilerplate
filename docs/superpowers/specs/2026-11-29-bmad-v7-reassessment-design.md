# BMAD v7 reassessment: design (issue #24)

## Intent

BMAD v7.0.0 now covers much of what this template built itself, or planned to build: the dev loop, review, model routing and issue publishing. Before #23 (swappable spec system) and #10 (model router) go further, decide for each part of the template whether to replace it with BMAD, integrate BMAD into it, or keep it, so the template does not ship duplicate, conflicting or weaker versions of what BMAD provides.

## Verdict rule (owner decision)

Where BMAD and the template overlap, BMAD wins. BMAD is widely used and tested (55.9k GitHub stars), while our versions have only had a few spike runs. A developer who spawns this template already trusts BMAD because we recommend it, so we do not pick parts of it to replace with our own.

- **Replace**: BMAD covers the part, so our version goes.
- **Integrate**: BMAD does the work, and our wrapper stays around it. The wrapper is worth keeping: CI workflows, budget caps, loop limits, context trimming (`trim-skills`), telemetry and cost reporting, and "a human merges".
- **Keep**: for what BMAD does not provide (lean settings, graphify, staleness checks, file-ownership layers, protected paths).
- Where BMAD needs to get past one of our guardrails, the guardrail changes. Example: v7 `bmad-build` writes plan files and `deferred-work.md` into the output folder (`_bmad-output/`), which our deny rules and hook currently block.

## Owner decisions on early findings

These are code changes, so they become follow-up issues rather than part of #24:

- `.agents/` (where v7 skill files live) does not need protecting; our dev agents are unlikely to edit other agents. Record this as accepted.
- `trim-skills.mjs` keeps the BMAD skills in CI, because v7 installs them as links, which it skips. That is right: they are installed to be used. It should log that it found BMAD installed.
- `vendor.json` detection must recognise both a v6 and a v7 install and report which version is installed (v7 has no `_bmad/_config/manifest.yaml`).

## Method

Read only. Compare the installed v7 skills (`SKILL.md`, `bmod.toml`, step and help files, `_bmad/config.toml`) with our files. No trial runs and no API spend.

## Deliverable

`docs/superpowers/specs/2026-11-29-bmad-v7-reassessment.md` (template-only through `docs/superpowers/**`), containing:

1. The verdict rule.
2. A table per template part (each row of the issue's overlap table) and per guardrail, with what v7 provides, what we have, any conflict and the verdict with its reason.
3. Every template file that names v6 paths or skills, with the v7 equivalent.
4. A recommendation on the BMAD pin (6.12.0 or 7.x) and on the new prerequisites (Node 22+, `uv` with Python 3.11+) for spawned projects.
5. Notes for #23 and #10: what changes in their design.
6. Drafts of the follow-up issues, one per replace or integrate verdict plus the three owner findings above. They are filed only after the owner has reviewed the drafts.

## Non-goals

- No code, config or workflow changes in #24.
- No changes under protected paths.
- Nothing posted to GitHub without owner approval.
