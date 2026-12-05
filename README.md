# agentic-boilerplate

Template for agentic software projects: Claude Code agents, lean per-project context, BMAD, graphify, protected paths, cost alerts in CI, and documented decisions. The guardrails reduce mistakes, security leaks and cost; they are not a sandbox, and the [security model](docs/agentic/security-model.md) lists where they stop.

This is an opinionated view on agentic development and on what's important in an agentic development setup, be it a one man job or a project for one or more dev teams.

- all

Licence: MIT. What is proven and what is still a pilot is in the [register](docs/agentic/register.md).

## What you get

- **Lean context**: your own plugins, claude.ai connectors, MCP servers, skills and built-in tools load in every session and cost context on every request, while most of them are not needed for code. `init.mjs` lets you switch them off for this project only, per item, with recommendations pre-ticked; your other projects keep your full setup. On one developer's setup this cut a one-line prompt from about 40k to 22.6k input tokens (44% less on every request). Run it again any time with `node scripts/run.mjs lean` ([lean settings](docs/agentic/lean-settings.md), [ADR 0011](docs/agentic/adr/0011-lean-per-project-settings.md)).
- **Agents** in `.claude/agents/`: `claude-dev` runs a GitHub issue end to end through BMAD's `bmad-build-auto` (plan, code, tests, self-review) and opens the PR, or comments why it stopped. `reviewer` reviews a PR, in a lighter mode when CI runs it.
- **Workflows** in `.github/workflows/`: `claude.yml` starts the dev agent when an issue, comment or review mentions `@claude`. `ci.yml` runs your `--check` command, scans for secrets with gitleaks and posts an independent review on each PR. Add the label `dev:deepseek` to an issue to run it on DeepSeek instead (a pilot, not yet verified; [ADR 0007](docs/agentic/adr/0007-model-agnostic-base-url.md)).
- **Guardrails**: a `protect-paths` hook and permission denies stop agents from editing `.claude/` and `.github/workflows/` (exact for file tools, best effort for Bash); merge is not allowed and the common forms of force-push are denied (other spellings are not caught); CODEOWNERS makes you the reviewer for `.github/`, `.claude/`, `CLAUDE.md`, `AGENTS.md`, `docs/adr/`, BMAD's `_bmad/config.toml` and `_bmad/custom/`, and dependency manifests and lockfiles ([ADR 0004](docs/agentic/adr/0004-protected-paths.md)); on a private repository this needs GitHub Pro, Team or Enterprise, and without branch protection it only asks. BMAD's skills write `_bmad/` and `_bmad-output/`, so those are not protected ([ADR 0015](docs/agentic/adr/0015-bmad-folders-unprotected.md)).
- **Cost alerts**: each run reports its cost and flags an overrun after the run; this alerts, it does not stop spending (turn and time limits do). Defaults are $5 for the dev agent and $1 for the review; override them with the repository variables `MAX_COST_USD_DEV` and `MAX_COST_USD_REVIEW` ([ADR 0003](docs/agentic/adr/0003-budget-cap-and-loop-limits.md)). Models are set with `DEV_MODEL` and `REVIEW_MODEL` ([ADR 0002](docs/agentic/adr/0002-model-allocation.md)).
- **Decisions**: the template's own ADRs are in [docs/agentic/adr/](docs/agentic/adr/) and indexed in [docs/agentic/decisions.md](docs/agentic/decisions.md); your project's go in `docs/adr/`.

Agent runs started by `@claude` use your repository's own `ANTHROPIC_API_KEY`, and anyone with write access can start one. Read the [security model](docs/agentic/security-model.md) before you give someone access.

## Spawning a new project

1. Create a repo from this template (`gh repo create <name> --template <owner>/agentic-boilerplate`).
2. Fill in the placeholders:
   `node scripts/init.mjs --name "My App" --description "One line." --owner @your-github-username --check "npm test"`
   (rewrites `CLAUDE.md`, `.github/CODEOWNERS` and `.github/workflows/ci.yml`; safe to re-run).

   | Flag            | What to fill in                                                                                                                    | Ends up in                                                                                  |
   | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
   | `--name`        | Project name, one line, at most 100 characters. Example: `"Invoice Tracker"`.                                                      | `CLAUDE.md` title                                                                           |
   | `--description` | What the project does, one line, at most 300 characters. The agent reads it as context.                                            | `CLAUDE.md`, under the title                                                                |
   | `--owner`       | Your GitHub handle (`@your-username`) or an org team (`@your-org/team-name`). `@me` does not work.                                 | `.github/CODEOWNERS`: who must review changes to protected paths and ADRs                   |
   | `--check`       | The command that proves the project is healthy. Examples: `"npm test"`, `"npm run lint && npm test"`, `"pytest"`, `"dotnet test"`. | `CLAUDE.md` (agent runs it before opening a PR) and `.github/workflows/ci.yml` (CI runs it) |
   | `--offline`     | Optional. Skips the GitHub lookup that checks the owner exists.                                                                    |                                                                                             |

   All four values are required and validated before anything is written; if one is invalid the script lists every problem and changes no files. The owner is looked up with `gh api` (a warning, not an error, if `gh` is unavailable). Pick `--check` carefully: it is not validated beyond being non-empty, so a wrong command only fails when CI or the agent runs it. To change a value later, edit the three files by hand; once the placeholders are gone, re-running `init.mjs` changes none of them and only repeats the two steps below.

   Next, `init.mjs` asks which of your own plugins, claude.ai connectors, MCP servers, skills and built-in tools should load in this project. Most of them are not needed for code and cost context on every request; the recommendations are pre-ticked (`[x]` = off). Your choices go into your own `.claude/settings.local.json`, which is gitignored and never synced. Pass `--lean recommended` to accept the recommendations without asking, or `--lean off` to skip the step. Change your choices later, or make them in a project someone else spawned, with `node scripts/run.mjs lean`. Details in [lean settings](docs/agentic/lean-settings.md).

3. Commit the components that `init.mjs` installed: as its last step it offers to install the BMAD and graphify versions pinned in `vendor.json` (`--install recommended` or `--install off` to answer in advance), and CI runs the BMAD skills from the checkout. BMAD v7 needs Node 22+ for its installer and `uv` with Python 3.11+ to run its skills; graphify needs `uv` or `pipx`. If something was skipped, install the missing tool and run `node scripts/run.mjs install`. On Windows without symlink rights, an install that links skill folders needs `--copy` ([vendoring guide](docs/agentic/vendoring.md)). Publishing tickets with Sofia's GitHub store also needs `gh` 2.94+. Upgrade BMAD by changing its pin in `vendor.json` and reinstalling ([vendoring guide](docs/agentic/vendoring.md)).
4. Run `node scripts/check.mjs`. It lists leftover placeholders, missing components, and the repository secrets and variables to set (`ANTHROPIC_API_KEY` is required; it queries them with `gh` when available, `--offline` skips that). Exit code 1 means something blocks use.
5. Turn on repository settings. No script does this for you, and what is available depends on the plan ([ADR 0014](docs/agentic/adr/0014-security-checks-and-dependencies.md)):

   | Setting                             | Public repository | Private repository                            | Where                                                                                                                  |
   | ----------------------------------- | ----------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
   | Secret scanning and push protection | Turn on           | Paid add-on (GitHub Secret Protection)        | Settings > Security and quality > Advanced Security > Secret Protection > Enable, then Push protection > Enable        |
   | Dependabot alerts                   | Turn on           | Turn on                                       | Settings > Security and quality > Advanced Security > Dependabot alerts > Enable                                       |

   On every plan, `ci.yml` also scans the history for secrets with gitleaks, in a `secrets` job that needs a Linux x64 runner. It finds a secret only after the push: rotate it, removing it from the code is not enough. A false positive goes in `.gitleaksignore` or gets a `gitleaks:allow` comment.
6. In a Claude Code session, run the `bmad-project-context` skill once. It moves the seeded `CLAUDE.md` into a verified block in `AGENTS.md` and keeps it current: refresh it after big changes, and let it record pitfalls from mistakes you see agents make. Accept its proposal to reduce `CLAUDE.md` to `@AGENTS.md`: CI still reads the rules through that import (see the [register](docs/agentic/register.md)).

## Commands

Not every script is meant to be run by hand. Ask the dispatcher what you can run, and with which flags:

```
node scripts/run.mjs                    # every command, grouped by who runs it
node scripts/run.mjs help staleness     # purpose, flags, exit codes and an example
node scripts/run.mjs staleness          # shorthand for node scripts/staleness.mjs
node scripts/run.mjs check --offline    # flags are passed straight through
```

The list comes from [scripts/commands.json](scripts/commands.json). Use `node scripts/run.mjs help <command>` for the details of any command below.

## Checking for updates

Nothing checks on a schedule (ADR 0010, in `docs/template/adr/` of the template repository). When you want to know whether you are behind, run `node scripts/staleness.mjs`. It is read-only and reports the template, the pinned BMAD and graphify versions, and the GitHub Actions and the gitleaks version in your workflows, with what changed or where to read about it. Exit code 0 means current, 1 something is outdated, 2 a check could not run.

## Updating a project

When `staleness.mjs` says the template is ahead, a human brings the agentic layer up to date with `sync.mjs`. It never runs on its own and touches only the paths the agentic layer owns ([layers.json](layers.json)); a file you changed that the template also changed is reported as a conflict and left alone.

```
node scripts/sync.mjs                 # dry-run: what would be added, updated, deleted, or conflicts
node scripts/sync.mjs --diff          # the same, with a unified diff per update and conflict
node scripts/sync.mjs --apply         # write it (commit or stash your own changes first)
node scripts/sync.mjs --apply --force # also take the template's version for conflicts
```

Afterwards review `git diff`, run your check and open a pull request. Read the changelog entry's **Action required** line first. Keep your own tests in `tests/`, not in `tests/agentic/`: that directory holds the template's tests and is synced.

## Cost and usage report

Every agent run in CI appends one line to `telemetry.jsonl` and uploads it as a `telemetry-*` artifact (30 days). To see what the runs cost over time:

```
node scripts/report.mjs --github --since 30d            # download the artifacts of this repository
node scripts/report.mjs --github --since 30d --by week  # one row per week instead of per job
node scripts/report.mjs --from downloads/ --json        # telemetry.jsonl files you already have
```

## Documentation

Start at [docs/agentic/README.md](docs/agentic/README.md), which lists the documents in reading order:

- [Architecture](docs/agentic/architecture.md): the moving parts and how a run flows from issue to PR.
- [Security model](docs/agentic/security-model.md): who can start the agent, who spends the key, the controls and their known gaps.
- [Decisions](docs/agentic/decisions.md): what was chosen, what was rejected, how well tested.
- [Register](docs/agentic/register.md): what is proven, what is only prescribed, and where help is wanted.
- [Vendoring](docs/agentic/vendoring.md): how BMAD and graphify are pinned and checked.

In the template repository there are also `CONTRIBUTING.md` (how to help the template, including how to run the agents from a fork with your own key), `SECURITY.md` (how to report a vulnerability) and `docs/template/fork-guide.md` (for making your own variant). `init.mjs` removes them from a spawned project.

## Working on the template itself

The template's scripts have tests in `tests/agentic/` (the synced ones) and `tests/`. Run them with Node 22 or later, using the glob form (the same as `template-ci.yml`):

```
node --test "tests/**/*.test.mjs"
```

A release is cut with `node scripts/release.mjs <x.y.z>` after bumping `template.json` and `CHANGELOG.md` (ADR 0008, in `docs/template/adr/` of the template repository); it only creates the tag and never pushes. `init.mjs` deletes the template-only files in a spawned project, so these instructions apply to the template repository.

## Layout and ownership

Every file belongs to one layer, listed in [layers.json](layers.json):

| Layer                                                                                                                  | Owner                                                                                                         | Synced to spawned projects             |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| agentic (`.claude/agents`, hooks, `settings.json`, `.github/workflows`, `scripts/`, `tests/agentic/`, `docs/agentic/`) | this template                                                                                                 | yes, by a human running `sync.mjs`     |
| vendored (`_bmad/`, BMAD skills in `.agents/skills/` and `.claude/skills/`, `graphify` skill)                          | upstream, version pinned in `vendor.json`, installed per project (see [vendoring](docs/agentic/vendoring.md)) | no, `vendor.mjs verify` checks the pin |
| project (`src/`, `tests/` except `tests/agentic/`, `docs/adr/`, `_bmad/custom`, seeded `CLAUDE.md`/`README.md`)        | the spawned project                                                                                           | never                                  |

`CLAUDE.md` contains `{{PLACEHOLDERS}}` that `init.mjs` fills in. It also deletes the files that are about the template itself (the `template-only` layer in `layers.json`: the template's CI, changelog, design docs and release script). See ADR 0009 in `docs/template/adr/` of the template repository. The table leaves out the seeded files (copied once, then yours) and the template-only files; [architecture](docs/agentic/architecture.md#layers-and-ownership) lists all five groups.
