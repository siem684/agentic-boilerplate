# 0012. Security posture: limit damage, do not isolate

- Status: accepted

## Context
The agent runs code it has just read or written, on the same CI runner that holds the credentials of the run. The template has no sandbox. These choices were made one by one and described in the [security model](../security-model.md), but not recorded as a decision with its alternatives.

**The jobs' `permissions:` block does not limit the agent's GitHub token.** Without a `github_token` input, `claude-code-action` exchanges the job's OIDC token (`id-token: write`) for a token of the Claude GitHub App with write access to contents, pull requests and issues. It sets that token as `GH_TOKEN` for the session, removes the credential `actions/checkout` stored and gives git the App token instead. `permissions:` in the workflow limits only the workflow's own `GITHUB_TOKEN`. This was read from the action source at `acfe7992852970efb4fee683d63d628e3e52df67`, the commit pinned in the workflows. It was not observed in a run.

## Decision
The template limits what a wrong or manipulated agent can damage. It does not try to isolate the agent.

- **A human merges.** This is the control everything else depends on.
- **Only people with write access can start a run.**
- **Protected paths** keep the agent out of its own guardrails ([ADR 0004](0004-protected-paths.md), [ADR 0015](0015-bmad-folders-unprotected.md)).
- **The runner is temporary:** a GitHub-hosted runner that is discarded after the job.
- **Runs are bounded** by an allowed-tools list and by turn and time limits ([ADR 0003](0003-budget-cap-and-loop-limits.md)).
- **The review job asks for no write access to contents.** The review step sets `additional_permissions: contents: read`, so the action requests an App token that can read contents and still write to pull requests and issues. The comment comes from `claude[bot]`, so the automated fix round keeps working.

## Accepted risks
- **The model API key is reachable by code the agent runs** (`ANTHROPIC_API_KEY`, or `DEEPSEEK_API_KEY` with the `dev:deepseek` label).
- **A token that can write to the repository is on the same runner** as that code. In the development job this is intended: it pushes branches.
- **Network access is not restricted.** Code on the runner can send what it can read to any host.
- **The human merge is the control everything depends on.** A reader who merges without reading removes it.
- **`uv run` is unrestricted code execution** in both jobs, and so are `node`, `npm` and `npx` in the development job. The review job also has `Write` and `Edit`.
- **`_bmad/` and `_bmad-output/` are writable** (ADR 0015), so an agent can change how BMAD's skills build and review. `CODEOWNERS` names `_bmad/config.toml` and `_bmad/custom/` only, and `vendor.mjs verify` checks just the version.

## Consequences
- The setup suits repositories where everyone with write access is trusted with the key.
- A project with higher demands has to add isolation itself.
- **Two limits of the review job's token.** Whether the token service honours the lower permission has not been verified in a run. And code in a job with `id-token: write` could in principle repeat the exchange and ask for a token with more rights.

## Alternatives
- **A sandboxed or self-hosted runner:** rejected. A self-hosted runner is a machine to maintain that keeps state between runs, and a sandbox that fits every language and toolchain would be a product of its own. The GitHub-hosted runner is already discarded after the job.
- **A network allowlist**, for example with an egress-control action: rejected. Every project needs its own list of package registries and services, it adds a third-party action to both jobs, and the model API and GitHub, which must stay reachable, can themselves carry data out.
- **Keeping the key away from the agent's shell:** rejected. The CLI that needs the key starts the shell in the same job, so this takes a proxy outside the runner that holds the key, which the template does not ship.
- **`persist-credentials: false` on the review job's checkout:** rejected because it has no effect. The action removes the checkout credential anyway and uses its own App token.
- **`github_token: ${{ github.token }}` on the review step, without `id-token: write`:** rejected. GitHub would enforce `contents: read`, but comments made with that token start no workflows, so the automated fix round would stop.
- **Changing nothing and only recording the risk:** rejected. The lower permission costs one line.
