# Design: model router spike (issue #10, spike 4)

## Intent

Spikes 2 and 3 measured fixed choices: always Opus, always Sonnet (with or without the advisor), always Haiku. They did not test a router. This spike tests whether a router can pick the build model for each issue well enough to save money without losing quality, and whether Jev or Haiku makes the better router.

The owner wants to use Jev, but only if it is tested and gives good decisions. Projects spawned from the template should later be able to choose Jev or Haiku as their router. Haiku is the default for developers who want to stay with Anthropic alone. This spike decides whether Jev is offered at all. The template feature is a separate issue that follows the spike.

## The pipeline under test

The decision is made once per issue, before the build starts:

1. **Triage (Haiku)** turns the issue into structured acceptance criteria. It also checks two more things:
   - **Completeness:** whether the issue text is complete, and what is missing.
   - **Complications:** duplicate or two-part requirements, conflicting requirements, assets or files the agent may not be able to reach, and a route in the issue that may not work. Spikes 2 and 3 showed that these signals predict failure; size did not.
2. **Router (Jev, or Haiku as the alternative)** reads the issue text and the triage output, and returns `sonnet` or `opus` with a probability. Sonnet is chosen only if P(sonnet) ≥ 0.75.
3. **Build** runs `claude-dev` on the chosen model. The subagents keep the models in their agent files, so the fixer stays on Opus.
4. **Review** runs on the other model: Opus reviews a Sonnet build, and Sonnet reviews an Opus build.

The router's criteria carry what the spikes learned about where Sonnet saves money:

| Issue | Route | Evidence |
|---|---|---|
| Small, routine | Opus | With the loop, Sonnet saved nothing on T1 ($0.46–0.63 against $0.49 for Opus) |
| Medium, clearly specified | Sonnet | T4: $0.92–1.00 against $1.82; passed 1 of 2 runs |
| Large by amount of work, clearly specified | Sonnet | T6: $0.66–0.71 against $1.70; passed 2 of 2 |
| Any complication, or needs judgement | Opus | Sonnet failed T5 in 4 of 4 runs; T2's hidden second requirement (Haiku missed it twice) |

## Goals

- Measure how good Jev's and Haiku's routing decisions are against labelled issues.
- Measure the money saved, and the wrong routes to Sonnet, with each router at a 0.75 threshold.
- Measure whether an Opus reviewer catches Sonnet misses that pass every check. Examples are T4, where Sonnet's test measured layout width and ignored transforms.
- Test the owner's assumption that the Opus fixer handles hard cases anyway. The fixer question path (`QUESTION:`, commit `069b5a7`) did not exist during spikes 2 and 3. In those spikes the fixer ran only on failing checks, never to settle a question, and Sonnet stopped and asked a human on T5.

## Non-goals

- Building the router into the template (the router setting, the triage changes, the CI wiring and the ADRs). That is the follow-up issue, and it happens only after this spike.
- Routing per message (Jev's proxy mode) or switching models in the middle of a run.
- Haiku as the build model. Spike 3 showed it is not safe unsupervised.
- Escalation on failure (a cheap run first, Opus after a failure). It stays an open question. The scoring below does put a price on a wrong route as Sonnet's cost plus an Opus rerun.

## Anti-goals

The spike fails even if every script runs, if:

- The router is judged on whether the checks pass ("green") alone. The costly misses in spikes 2 and 3 were green. A success is green, plus the reference tests and the Opus review.
- Jev is recommended on its probability scores without checking them against labels. A calibration study cited by Pulumi found Jev overconfident when the options encode your own policy.
- Anything is posted to issues or pull requests without the owner's approval.

## Constraints

- **Budget.** $50 for spikes 2–4 together; $16.49 is spent. The harness guard stops at $45, which leaves about $28.50. This spike is planned at about $20–27. *My call*, cheapest and most informative first:
  1. Triage v2 and both routers on T1–T6.
  2. The live T5 runs.
  3. Opus reviews of the existing Sonnet builds.
  4. T7–T12 one issue at a time, with its pair of runs and its review.
  If the guard comes near, drop the last issues of T7–T12, keeping at least 4. Reviews are not dropped. TypeSafe fees (about $0.00003 a call) are logged separately and do not count toward the guard.
- **Isolation, as in spikes 2 and 3.** Sandboxes built from the issue's base commit with a single commit and no history. No pushing, GitHub or web access. Only project settings load. The issue text goes into the prompt. Each run is capped at 40 turns and $6. One run at a time, because the Playwright port 4173 is fixed.
- **Jev access.** Jev is called through TypeSafe's own API (`https://api.typesafe.ai/v1/systemone`, the Choice primitive). That call returns only a decision and its probabilities. OpenRouter's `typesafe/jev-router` does not fit: it forwards the request to a model itself, and it takes no custom criteria. TypeSafe receives only the issue text and the triage output. The owner supplies `TYPESAFE_API_KEY` from `console.typesafe.ai`. Keep it in an environment variable and never in a file.
- **Anonymised write-up.** Call the project "a static portfolio site". Use no issue numbers from that repo, and refer to tasks as T1–T12.
- **Protected paths.** Agents never edit `.claude/`, `.github/workflows/`, `_bmad/` or `_bmad-output/` in this repo. Inside the sandboxes, overlaying agent files is the harness's job and is allowed.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| A | Score the routers offline against labelled issues: label more issues, run the new triage and both routers, score them, and run the Opus reviewer on the Sonnet builds | Cheap and repeatable, and it can be rerun on every model release. It does not test the fixer question path live |
| B | Run the whole pipeline live for every issue | The most realistic, at about twice the cost. The router is still judged on the same 12 issues |
| **C (chosen)** | **A, plus 2 live Sonnet runs on T5 with the current agent files** | **Keeps A's cost and repeatability, and tests directly whether the Opus fixer rescues Sonnet on judgement work. About $2 more** |

The owner chose C. If the fixer rescues Sonnet on T5, the router can afford to be less strict.

## What gets built and run

### 1. Labelled issues (T1–T12)

- T1–T6 are the tasks from spikes 2 and 3, and their existing results are reused.
- T7–T12 are about 6 more medium or large closed issues from the same site. Each needs a merged solution to take the base commit and the reference tests from. *Builder's call:* include issues that are clearly specified and issues that need judgement, or every label comes out "Sonnet" and the test means nothing.
- Each of T7–T12 gets one Opus reference run and one Sonnet run. Both use the current agent files from this template, overlaid as in spike 3. The Sonnet run keeps the subagent models from the agent files, so the fixer runs on Opus.
- **Label** for each issue, with a reason:
  - **Sonnet** if the Sonnet run passes and costs at least 25% less than Opus. A pass means green, with the reference tests read by hand, as in spikes 2 and 3. *My call:* the Opus review is not part of the label. It is scored against the label in step 4, so the review is not checking itself.
  - **Opus (judgement)** if the issue has a complication, or if the Sonnet run missed a requirement. T2 is in this class because of its hidden second requirement. T4 is in it too, because Sonnet missed in 1 of 2 runs.
  - **Opus (cost)** if Sonnet passed but saved less than 25%. T1 is in this class. T3 had no Sonnet run; it is small and has no complication, so it is labelled Opus (cost).
- *My call:* the T1, T4 and T6 labels come from spike 3's Sonnet runs. In those runs every subagent was forced to Sonnet and the question path did not exist. Note that difference as a limitation and do not rerun.

### 2. Triage v2

A standalone Haiku prompt that produces the existing triage JSON plus `completeness` (`complete` and `missing[]`), `complications[]` (`kind` and `detail`), and `size` (`small`, `medium` or `large`, with whether it is large by work or by judgement). Run it on T1–T12. *My call:* the build runs keep the current triage agent, and triage v2 is only the router's input in this spike. It goes into `.claude/agents/triage.md` as part of the template feature, which is a human edit.

### 3. Routers

- **Jev:** one Choice question with two options, `sonnet` and `opus`. Each option's criteria text comes from the route table above. The input is the issue text plus the triage v2 JSON. Use Jev's returned probability.
- **Haiku:** the same criteria and input. LLM self-reported confidence is not reliable, so *my call* is to run it 5 times and use the share of `sonnet` answers as its probability.
- Run each router 3 times per issue to measure stability. For Haiku, each repeat is 5 samples, so 15 calls per issue. Choose Sonnet if P(sonnet) ≥ 0.75.
- *My call:* "small stays on Opus" lives in the router's criteria and is not a hard rule in code, so the test measures whether the router gets it right.

### 4. Opus review of Sonnet builds

Run the `reviewer` agent on Opus. It gets the diff, the acceptance criteria and the files, with no GitHub access. Run it on every Sonnet build of T1, T4, T6, T7–T12 and the T5 live runs; the spike 3 sandboxes for T1, T4 and T6 still exist. *My call:* skip the self-check commands in the review, as CI mode does. The scoring step already ran them, and Playwright is what makes a review expensive. Score the review against the label: does it block the builds that missed, and pass the builds that were correct? *My call:* Sonnet reviewing Opus builds is what CI already does, so it is not measured here.

### 5. Live T5 runs

Two Sonnet runs on T5 with this template's current `claude-dev.md` and `fixer.md` overlaid, and the fixer on Opus. Record whether Sonnet asks the fixer a `QUESTION:`, what the fixer decides, the outcome, and the cost against Opus's $1.92. *My call:* these runs come before the routers are scored, and their result is only reported. They change neither T5's label nor the pass bar in this spike. If the fixer rescues Sonnet in both runs, that becomes input for loosening the criteria in a follow-up.

## Scoring: what counts as a good router

For each router, compute over T1–T12:

- **Cost:** the chosen model's run cost.
  - A Sonnet route on an Opus (judgement) issue costs Sonnet's run plus Opus's run, as a rerun.
  - A Sonnet route on an Opus (cost) issue costs Sonnet's measured run. For T3, which has no Sonnet run, it costs Opus's run, since T1 showed no saving on small work. Compare with always-Opus, always-Sonnet, and the best possible routing, which follows the labels.
- **Wrong routes to Sonnet**, listed per issue. These are the expensive errors.
- **Unneeded Opus routes:** money left on the table.
- **Stability:** the share of issues that get the same decision in every repeat.

*My call, for the owner to check:* a router is good enough to adopt if:

- it sends no Opus (judgement) issue to Sonnet;
- it gives the same decision on at least 10 of 12 issues in every repeat; and
- it saves at least half the money the best possible routing would save.

Jev is offered in the template only if it meets this bar. Haiku is the default either way, provided it meets the bar too. If neither meets it, the default stays always Opus (ADR 0002).

## Output

- Untracked harness in `.superpowers/spike4/`, built from spike 3's `spike.mjs`, with results next to the sandboxes as before.
- A report in `docs/agentic/spikes/` through a PR without `Closes`, in the style of the existing report. A human merges.
- An update to the routing rows of the Claude Docs spike report, after the owner approves.
- If a router passes, a draft of the follow-up issue for the template feature: a router setting with Haiku as default and Jev as an option, triage v2, the reviewer model following the build model, and ADR changes. ADR 0002 gets a router row. A new ADR, or an extension of ADR 0007, covers Jev as an opt-in provider with its own key, mirroring ADR 0007's rules: no fallback between keys, and an unknown provider resolves to an empty key. Lines go into `security-model.md` and against ADR 0005 on sending issue text to TypeSafe. No ADR currently commits the template to a single provider.

## Left to the builder

- Which closed issues become T7–T12, within the mix rule above.
- The exact wording of the triage v2 prompt and the Jev criteria texts.
- Harness structure: script names, and whether to extend `spike.mjs` or write new scripts next to it.
- How the reviewer gets the diff and the criteria without GitHub access.

## Limits known up front

- 12 issues, one Sonnet run per new issue, and one kind of work (a static front-end site). The labels carry run-to-run variance: T4 passed 1 of 2.
- T1, T4 and T6 labels come from a different subagent setup than T7–T12.
- Jev publishes no accuracy figures, and its probabilities are not checked independently beyond this spike.
