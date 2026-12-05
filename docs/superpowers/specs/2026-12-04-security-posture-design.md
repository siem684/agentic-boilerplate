# Design: security posture ADRs and baseline checks (#25)

Date: 2026-12-04. Status: approved by the owner on 2026-12-04, with approach A for the review job's token.

Issue #25 is the base. This document records only what changes or sharpens it.

## Intent

Record the security choices as decisions and close the cheap gaps, in a way that works for anyone who spawns a GitHub project from the template: any language, any plan, public or private, personal account or organization.

Non-goals are those of the issue: no sandbox, no network restriction, no branch protection.

## What the issue got wrong

1. **Secret scanning is not free everywhere.** On private repositories it needs a paid add-on. Dependabot alerts are free; CodeQL on private repositories is paid.
2. **`CODEOWNERS` does nothing on a private repository on a free plan.** It needs Pro or Team there. The docs call it only "advisory without branch protection".
3. **`contents: read` does not stop the review job from pushing.** From the source of the pinned `claude-code-action` (`acfe799`): without a `github_token` input the action gets its own Claude App token with `contents`, `pull_requests` and `issues` write, sets it as `GH_TOKEN`, removes the checkout credential and gives git the App token instead. The job's `permissions:` block does not limit that token. Code run through `uv run` can therefore push. Not observed in a live run.
4. **`persist-credentials: false` would change nothing**, for the same reason.

Point 3 makes statements in `security-model.md` and a comment in `ci.yml` false. Both get corrected.

## Approaches

### Secret checking

- A. Repository settings only. Leanest; private free repositories stay unchecked.
- **B. Also scan with gitleaks in CI. Chosen by the owner.** Works on every plan and language; catches a secret only after the push.
- C. Also a local pre-commit hook. Catches it earlier, but every developer has to set it up.

### The review job's token

- **A. `additional_permissions: contents: read` on the review step. Chosen by the owner.** The action then asks for an App token without write access. One line; comments still come from `claude[bot]`, so the automated fix round keeps working. Limits: whether the token service honours a lower permission is unverified until a real run, and code in a job with `id-token: write` could in principle request another token.
- B. Pass `github_token: ${{ github.token }}` and drop `id-token: write`. GitHub enforces it, but comments made with that token start no workflows, so the fix round stops working.
- C. Change nothing and record the risk.

## Design

### Records

- **ADR 0012, security posture**: as in the issue, with the token finding above, the chosen token approach, and `persist-credentials: false` recorded as rejected because it has no effect.
- **ADR 0013, actions pinned by SHA**: as in the issue.
- **ADR 0014, security checks and new dependencies**:
  - Default everywhere: gitleaks in CI, Dependabot alerts.
  - Default where free (public repositories): secret scanning and push protection.
  - Optional: CodeQL, the ecosystem's audit command in `--check`, Dependabot version updates.
  - A new dependency needs a reason in the PR, including packages fetched without a manifest change (`uv run --with`, `npx <package>`). The reviewer's flag and the human merge work on every plan; `CODEOWNERS` only where the plan has it.
  - Without branch protection no check blocks a merge.
- `decisions.md` rows, `security-model.md` (each item marked accepted risk or gap), `README.md` and the vendoring or setup text.

### gitleaks

- A separate `secrets` job in `ci.yml`, not a step in `check`, so replacing the project's check steps cannot delete it. `review` needs both.
- The MIT binary, not `gitleaks-action` (which needs a license key for organizations). Version and SHA-256 pinned in the workflow; Linux x64 runner.
- Scans the full history (`fetch-depth: 0`) and redacts values in the log. False positives go in `.gitleaksignore` or a `gitleaks:allow` comment.
- Unlike `check`, it also runs in the template repository.
- `staleness.mjs` reports when the pinned version is behind.
- A found secret must be rotated; the docs say so.

### Smaller items

- `protect-paths` exits 2 on input it cannot parse.
- `## Security rules` in `CLAUDE.md`, as in the issue.
- `reviewer.md` step 5 checks the security rules (in `CLAUDE.md` or `AGENTS.md`) and flags new dependencies.
- `CODEOWNERS` lists manifests and lockfiles for Node, Python, Go, Rust, Java, .NET, Ruby and PHP.

### Existing projects

`sync.mjs` never updates `CLAUDE.md`, `CODEOWNERS` or `ci.yml`. The changelog gets an **Action required** note with the text to add, and warns that a secret already in the history fails the new job until it is rotated and listed in `.gitleaksignore`.

### Who changes what

An agent cannot edit `.claude/` or `.github/workflows/`. The hook, `reviewer.md`, `ci.yml` and the tests that depend on them go to the owner as one patch. Everything else is committed on `claude/issue-25-...`.

## Acceptance criteria

Those of the issue, with these changes:

- 1: ADR 0012 also records the App token finding and the chosen approach.
- 3: ADR 0014 records which checks work on which plan.
- 10: setup text says which settings exist on which plan.
- 11: `CODEOWNERS` covers the manifests of the ecosystems above.
- New: `ci.yml` has the `secrets` job with a pinned version and checksum, `review` needs it, and a test proves both.
- New: `staleness.mjs` reports an outdated gitleaks pin, with a test.
- New: the review step requests no write access to contents, with a test.
- New: no document or comment claims that `contents: read` keeps the review from pushing.

## Left out

- `check.mjs` reporting the repository settings.
- A pre-commit hook.

## Left to the builder

Wording, the exact scan command, the `CODEOWNERS` patterns, and the command that enables Dependabot alerts (not yet verified).
