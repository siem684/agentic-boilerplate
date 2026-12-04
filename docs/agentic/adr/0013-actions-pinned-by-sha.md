# 0013. Actions pinned by commit SHA

- Status: accepted

## Context
The workflows run third-party actions in jobs that hold repository tokens and the model API key. A tag such as `v5` can be moved to other code at any time, by the action's owner or by whoever takes over their account.

## Decision
- **Every `uses:` in the workflows names a full commit SHA**, with the version in a comment.
- **A downloaded tool is pinned by version and checksum.** The gitleaks binary of the `secrets` job ([ADR 0014](0014-security-checks-and-dependencies.md)) has its version and SHA-256 in `ci.yml`, and the download is checked before it is unpacked.
- **Upgrades are manual.** `node scripts/staleness.mjs` reads the version comments and the gitleaks version and reports what is behind.

## Consequences
- A moved tag cannot change what runs.
- Security fixes do not arrive by themselves: someone has to ask for the staleness report and change the pin.
- A new gitleaks version needs a new checksum too.
- The pin covers the action's own code, not what it downloads while running. For example, `claude-code-action` installs Claude Code with the install script from `claude.ai`.

## Alternatives
- **Full version tags (`@v5.0.1`):** rejected. They name one version by convention only and can be moved.
- **Major version tags (`@v5`):** rejected. They move by design, so what runs changes without a change in the repository.
