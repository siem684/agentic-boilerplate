# External components (BMAD, graphify)

BMAD and graphify are owned by upstream. The template does not ship their files. It pins the versions it was tested with in `vendor.json` and records how to install each one.

Why not copy the files in: BMAD's installer writes project-specific config, so a "clean" copy is not clean, and graphify has no confirmed upstream yet. Copies would also add many files to every diff.

| Command | Effect |
|---|---|
| `node scripts/vendor.mjs list` | Show components, pinned version and source. |
| `node scripts/vendor.mjs verify` | Compare the installed version (read from the file in `detect`) with the pin. Exit 1 if missing or different, and print the install command. |

`detect` is one rule or a list of rules, and a rule's `file` is one path or a list; the first file that matches gives the version. BMAD has two rules:

- **v7:** `version` in `bmod-method/bmod.toml`, under `.claude/skills/` (the pinned `-t claude-code` install writes real folders there) or `.agents/skills/` (an install that links).
- **v6:** `_bmad/_config/manifest.yaml`.

In CI, `scripts/trim-skills.mjs` never removes `bmad`, `bmad-*` or `bmod-*` skills, linked or copied, whatever its keep list says, so BMAD's build and review skills stay available to CI jobs. When BMAD is installed it prints one line saying so.

To see whether a newer version exists upstream, run `node scripts/staleness.mjs` (needs the network; it also covers the template and the GitHub Actions).

`vendor.mjs` is read-only and offline. Customisations of BMAD go in `_bmad/custom`. The agent must not install or upgrade (see `CLAUDE.md`, Staying current).

## Installing

`init.mjs` installs the pinned versions as its last step (`scripts/install.mjs`). In a terminal it asks first; `--install recommended` skips the question and `--install off` installs nothing. Without a terminal and without the flag it installs nothing and prints the commands. To run the step again later: `node scripts/run.mjs install`.

- It runs each component's `install` command from `vendor.json`, then `vendor.mjs verify`. A component already at its pin is left alone.
- BMAD needs Node 22+ and `uv`. graphify needs `uv`, or `pipx` (then it runs `installWithPipx`). A component with a missing prerequisite is skipped, and a failed install is a warning.
- The files in a component's `restore` list are put back as they were after its install. graphify's installer appends a section to `CLAUDE.md`, writes `.claude/CLAUDE.md` and registers hooks in `.claude/settings.json`. `settings.json` belongs to the template, so keeping those hooks would make `sync.mjs` report it as a conflict and skip its updates. `CLAUDE.md`'s Knowledge graph section already says when to use the graph. If you run graphify's command by hand, undo those changes yourself.

Commit the installed files: CI runs the BMAD skills from the checkout. Upgrades are run by a human: change the pin in `vendor.json` (the version in every install command too), run the command, and commit both.

## BMAD v7

**Prerequisites.**

- **Node 22+** for the installer (`npx bmad-method`).
- **`uv` with Python 3.11+** wherever a BMAD skill runs: your machine and both CI workflows (they install `uv` with `astral-sh/setup-uv`). Every v7 skill starts with `uv run` and stops if `uv` is missing. `node scripts/check.mjs` reports both when BMAD is installed.
- **`--copy`** on Windows without symlink rights, for an install that would link skill folders: it copies them instead. The pinned command (`-t claude-code`) wrote real folders to `.claude/skills/` in a trial install of 7.1.0, so it needs no `--copy`.
- **`gh` 2.94+**, only if you publish tickets with Sofia's (`bmad-agent-po`) GitHub store. CI does not publish, so it does not need it.

**Install** (init does this, see Installing) with the command in `vendor.json` (`npx bmad-method@<pin> install -m method -t claude-code -y`). `-m method` installs the `core-tools` and `method` modules only; without it the installer adds modules whose skill descriptions cost context in every session. Then start Claude Code and say `bmad setup`.

**Update through the pin.** Change the BMAD version in `vendor.json`, then run the install command again at the new version, and commit both. Do not accept the `bmad` skill's own update offer (it runs `npx skills update` in the session): that moves the install past the pin, and `vendor.mjs verify` fails until the pin catches up.

**Migrating a v6 project.** Install the pinned v7 as above, then in Claude Code run `bmad setup` and `bmad migrate method`. The migration backs up `_bmad/` to `.v6-v7-migration-backup-<datetime>/` first, and moves v6 planning files into v7's ticket tree. Keep a project on v6 if it relies on a v6 module that has no v7 version yet.
