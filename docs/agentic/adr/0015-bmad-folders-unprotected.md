# 0015. BMAD's folders are not protected

- Status: accepted
- Supersedes the BMAD part of [ADR 0004](0004-protected-paths.md).

## Context
ADR 0004 kept agents out of `_bmad/` and `_bmad-output/`. That fit BMAD v6, whose skills were plain Markdown the agent only read. BMAD v7 (pinned since 7.1.0) does its work by writing these folders through the agent:

- **`_bmad-output/` is BMAD's working folder.** `bmad-build` and `bmad-build-auto` write their plan and result files there, `bmad-code-review` writes `deferred-work.md` and appends a `## Code Review` block to the plan, and Sofia (`bmad-agent-po`) writes and commits the ticket tree there.
- **`_bmad/` holds BMAD's config and customisations.** `bmad setup` saves its answers in `_bmad/config.toml`, Sofia's store setup writes `_bmad/custom/ticketing-store-config.toml`, and `bmad-customize` writes `_bmad/custom/<skill>.toml`. Rendering writes `_bmad/render/` through a script.

Under ADR 0004's rules none of these skills can run. The template's rule is that where BMAD and the template overlap, BMAD wins, and where BMAD needs to get past one of our guardrails, the guardrail changes (BMAD v7 reassessment, Guardrails).

v7 keeps its skill files outside these folders. The pinned install command (`-t claude-code`) writes them as real folders in `.claude/skills/`, as a trial install of 7.1.0 showed on 2026-12-01. An install that links instead keeps them in `.agents/skills/`, and `.claude/skills/bmad*` links to them.

## Decision
- **`_bmad/` and `_bmad-output/` are removed from `permissions.deny` and from the `protect-paths` hook.** Agents may write all of `_bmad/`, not only `config.toml` and `custom/` (owner decision).
- **`.agents/` is left unprotected.** It holds BMAD's skill files; our dev agents have no reason to edit other agents' skills, and `vendor.mjs verify` reports an install that moved off the pin (owner decision).
- **`CODEOWNERS` names `/_bmad/config.toml`, `/_bmad/custom/` and `/AGENTS.md`.** Agents may write BMAD's config and customisations, but a PR that changes them needs the owner's review, because `_bmad/custom/` can change how BMAD's own skills build and review. `AGENTS.md` is where `bmad-project-context` moves the rules from `CLAUDE.md`, which `CODEOWNERS` already names.
- **`_bmad-output/` has no owner.** It is BMAD's working folder, changed by every build.
- `.claude/` and `.github/workflows/` stay protected as in ADR 0004.

## Consequences
- BMAD's build, review, ticket, setup and customise skills run in local sessions and in CI.
- An agent can change BMAD's config or customisations in a PR. Without branch protection `CODEOWNERS` is advisory (ADR 0004, Known gaps), so this relies on the owner reading such PRs. This is an accepted risk, listed with the security posture (#25).
- An agent can also change the rest of `_bmad/`, such as rendered skills or scripts. `vendor.mjs verify` does not see this, because it checks only the version. Review of the diff is the control.

## Alternatives
- **Open only `_bmad/config.toml`, `_bmad/custom/` and `_bmad-output/`, keep the rest of `_bmad/` protected.** Rejected by the owner: rendering and setup write elsewhere in `_bmad/`, and a partial rule would need to follow every BMAD release.
- **Keep both folders protected and let a human run every BMAD skill that writes them.** Rejected: no unattended build or review could run, which is what the template's CI loop is for.
- **Protect `.agents/`.** Rejected: BMAD's installer and its own update offer write there, and an install that drifts off the pin is caught by `vendor.mjs verify`.
