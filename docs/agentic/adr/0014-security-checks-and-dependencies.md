# 0014. Security checks and new dependencies

- Status: accepted

## Context
A spawned project can use any language, can be public or private, and can belong to a personal account or an organization on any GitHub plan. The template had no automated security check, and an agent could add a package without anyone being asked.

What GitHub offers depends on the plan (docs.github.com, read on 2026-12-04):

| Feature | Public repository | Private repository | Source |
|---|---|---|---|
| Secret scanning and push protection | Available | Paid (GitHub Secret Protection; for repositories of personal accounts only with Enterprise) | [security features](https://docs.github.com/en/code-security/getting-started/github-security-features), [secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) |
| Dependabot alerts | Available | Available on all plans | [security features](https://docs.github.com/en/code-security/getting-started/github-security-features), [configure alerts](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-dependabot-alerts) |
| Code scanning with CodeQL | Available | Paid (GitHub Code Security) | [code scanning](https://docs.github.com/en/code-security/code-scanning/introduction-to-code-scanning/about-code-scanning) |
| Code owners and protected branches | Available | Needs Pro, Team or Enterprise | [GitHub's plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) |

## Decision
**On by default, on every plan:**
- **A gitleaks scan in CI.** A `secrets` job of its own in `ci.yml`, so that replacing the steps of `check` cannot drop it. It scans the full history, redacts values in the log, and runs the MIT-licensed binary pinned by version and checksum ([ADR 0013](0013-actions-pinned-by-sha.md)). It needs a Linux x64 runner. The review job waits for it.
- **Dependabot alerts**, a repository setting the owner turns on.

**On by default where it is free (public repositories):** secret scanning with push protection, also repository settings.

**Optional, chosen per project:** CodeQL, the ecosystem's audit command (`npm audit`, `pip-audit` and so on) in the check commands, and Dependabot version updates.

**A new dependency needs a reason in the PR.** This includes packages fetched without a change to a manifest or lockfile, such as `uv run --with <package>` or `npx <package>`. Three things back the rule:
- the rule itself, in the `## Security rules` section of `CLAUDE.md`;
- the reviewer, which lists every new dependency, and the human who merges, on every plan;
- `CODEOWNERS` entries for manifests and lockfiles, only where the plan has code owners. They do not see a package fetched without a manifest change.

## Consequences
- **gitleaks finds a secret only after it has been pushed.** A found secret is compromised and has to be rotated; removing it from the code is not enough.
- A secret already in the history of an existing project fails the job until it has been rotated and its fingerprint is in `.gitleaksignore`.
- False positives go in `.gitleaksignore` or get a `gitleaks:allow` comment. Both silence the scanner, so a PR that adds one says why.
- **Without branch protection no check blocks a merge.** On a private repository on a free plan a failed scan or a blocking review is information for the person who merges, and `CODEOWNERS` does nothing there.
- The review job does not start when the secret scan fails.

## Alternatives
- **Repository settings only:** rejected. Private repositories on a free plan would have no secret check at all.
- **`gitleaks/gitleaks-action`:** rejected. It needs a license key for organizations; the binary does not.
- **A local pre-commit hook:** not shipped. It would catch a secret before the push, but every developer has to set it up.
- **CodeQL on by default:** rejected. It is paid on private repositories and the template does not fix a language.
- **Dependabot version updates on by default:** rejected. They open PRs on a schedule, and the template runs nothing on a schedule.
