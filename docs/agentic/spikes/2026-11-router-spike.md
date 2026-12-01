# Spike: a per-issue model router, Jev against Haiku (November 2026)

Part of issue #10 (model choice per task). This follows the [advisor spike](2026-11-advisor-spike.md) and the [model-tier spike](2026-11-model-tier-spike.md). It ran on 2026-11-29 and cost $0.09, which brings the three spikes to $16.58 of the $50 budget.

**Status: stopped after step 1 of 4.** Only the routing step ran, on T1–T6. The paid builds, the Opus reviews and T7–T12 were not run. The reason is under [Why the spike stopped](#why-the-spike-stopped).

## Question
Can a router pick the build model (Sonnet or Opus) for each issue from its text, well enough to save money without losing quality? And which makes the better router: Jev (TypeSafe's decision model) or Haiku?

A third arm, the **baseline**, makes no router call. It applies a fixed rule to triage's output, and it shows whether a router adds anything beyond what triage already finds.

**Decision rule** (fixed in the design before any run). A router is good enough to adopt if:

- it sends no issue that needs Opus's judgement to Sonnet;
- it gives the same decision in every repeat on at least 10 of 12 issues;
- it saves at least half of what the best possible routing would save; and
- it beats the baseline: fewer wrong routes to Sonnet, or the same number and more money saved.

Jev is offered in the template only if it meets this bar, and Haiku is the default if it meets it too. If no router beats a baseline that meets the first three points, the triage rule is recommended instead. If nothing passes, the default stays always-Opus ([ADR 0002](../adr/0002-model-allocation.md)).

## Method
- **Labels for T1–T6** come from the advisor and model-tier spikes:

  | Task | Label | Why |
  |---|---|---|
  | T1 small | Opus (cost) | Sonnet passed, but cost 111% of Opus |
  | T2 small | Opus (judgement) | Its requirement has a second half that is easy to miss; Haiku missed it twice |
  | T3 small | Opus (cost) | No Sonnet run; it is small with no complication |
  | T4 medium | Opus (judgement) | Sonnet missed in 1 of 2 runs |
  | T5 large | Opus (judgement) | Blocked asset; Sonnet failed 4 of 4 |
  | T6 large by work | **Sonnet** | Sonnet passed 2 of 2 at 40% of Opus |

- **Router input:** the original issue title and body only, with no comments, cut to 6,000 characters. In production a router would also see the refinement thread. The spike stripped that input so that it tested each router's own judgement on the same input.
- **Router prompt:** fixed and signed off before any run. It asks the router to judge size (the amount of work) and complexity (how much judgement the work needs) separately. Sonnet is meant only for medium or large work with low complexity, because the model-tier spike showed Sonnet saves nothing on small work.
- **Haiku:** 5 samples per repeat. The share of `sonnet` answers is its P(sonnet). Each sample also returns `size`, `complexity` and a reason. Haiku ran through the Claude Code CLI with no tools, a structured-output schema and no user instructions loaded.
- **Jev:** one Choice question with the options `sonnet` and `opus` and the same instructions and criteria. It returns a choice, probabilities and a confidence, and the spike used its P(sonnet). The spike reached Jev through defapi.org, a reseller (KeyStorm LLC), not TypeSafe's own API. The model was `jev-1.14.0`, and the replies named the dated snapshot `jev-1.14-20261014`.
- **Baseline:** "triage v2" (a Haiku prompt that writes acceptance criteria and lists completeness gaps and complications, each as a question for a human) ran on the same input. The rule picks Opus if triage finds the issue incomplete or raises any complication, and Sonnet otherwise.
- **Every arm:** 3 repeats per issue. Sonnet is chosen only if P(sonnet) ≥ 0.75.

## Results

| Task | Label | Baseline | Haiku: P(sonnet) per repeat | Jev: P(sonnet) per repeat |
|---|---|---|---|---|
| T1 | Opus (cost) | opus ×3 | 0, 0, 0 | 0.03, 0.03, 0.02 |
| T2 | Opus (judgement) | opus ×3 | 0, 0, 0 | 0, 0, 0 |
| T3 | Opus (cost) | opus ×3 | 0, 0, 0 | 0, 0, 0 |
| T4 | Opus (judgement) | opus ×3 | 0, 0, 0 | 0.04, 0.03, 0.03 |
| T5 | Opus (judgement) | opus ×3 | 0, 0, 0 | 0, 0, 0 |
| T6 | **Sonnet** | opus ×3 | 0, 0, 0 | 0.07, 0.07, 0.06 |

All three arms chose Opus in all 18 decisions each. That covers Haiku's 90 samples, and Jev chose Opus even before the threshold was applied, at a confidence of about 0.86. No sample errored.

Haiku's own judgement of each task (most common answer over 15 samples):

| Task | Size | Complexity |
|---|---|---|
| T1 | small | medium (12 of 15), low (3) |
| T2 | small | medium |
| T3 | small | medium |
| T4 | medium | high |
| T5 | medium | high |
| T6 | medium (13 of 15), large (2) | high |

Cost of routing, against the build costs from the earlier spikes (T2 and T3 use the local Opus runs):

| | T1–T6 build cost |
|---|---|
| Always Opus | $7.83 |
| Best possible routing (T6 on Sonnet) | $6.81 |
| Baseline, Haiku, Jev | $7.83 each |

Router call cost was small. Triage v2 cost $0.03 for 18 calls. Haiku cost $0.05 for 90 samples, about $0.003 per 5-sample decision. Jev's fees were $0.0018 for 18 decisions.

## Against the decision rule
This is a partial check on 6 of the planned 12 tasks. The bar counts 10 of 12 for stability, which is 5 of 6 here.

| Point | Baseline | Haiku | Jev |
|---|---|---|---|
| No wrong route to Sonnet | pass | pass | pass |
| Stable | pass, 6 of 6 | pass, 6 of 6 | pass, 6 of 6 |
| At least half of the best saving ($1.02) | **fail**, $0 | **fail**, $0 | **fail**, $0 |
| Beats the baseline | – | **fail**, equal | **fail**, equal |

**No arm passes.** On T1–T6 every arm is the same as always-Opus. Each one is right on 5 of 6 tasks, and misses only the one task where Sonnet would have saved money.

## Findings
1. **No router separates the issues.** Haiku, Jev and the baseline route everything to Opus. The two routers are not close to the threshold either: Jev's highest P(sonnet) is 0.07, on T6, the one Sonnet task, and Haiku's is 0.
2. **The routers rate the work as harder than the outcomes show.** Haiku calls T6 high complexity, but Sonnet built it twice. It calls the three small tasks medium complexity, which matches their Opus labels, but partly for the wrong reason: two of them are labelled Opus for cost, not judgement. The router prompt defines high complexity broadly, for example as a requirement that "must also hold in places the issue does not name". Most real issues meet one of those signals, so the prompt may produce Opus by construction. T1–T6 cannot show whether the prompt or the routers cause this, because they hold only one Sonnet task.
3. **The baseline rule is always-Opus in practice.** Triage v2 found a gap or a complication in every original issue text, in every repeat. Some complications were artefacts of the standalone setup ("CLAUDE.md not available", "not a git repository"). But every triage also raised real ones, such as T2's two-part "only once" requirement (3 of 3 repeats) and T5's unused asset.
4. **Cost is not the obstacle.** A Haiku or Jev decision costs a fraction of a cent, against a $0.5–2 build. A router only has to be right, not cheap.

## Why the spike stopped
The BMAD v7 reassessment (#24, PR #26, section "Notes for #23 and #10") reached three conclusions that apply here:

- The next step, paid Sonnet and Opus builds, would measure the template's current loop (`claude-dev` with `triage`, `qa-tester` and `fixer`). The follow-up in #30 replaces that loop with BMAD's `bmad-build-auto`, so those results would not carry over.
- BMAD v7 owns the router vocabulary. Its `core.models` config has a `router` tier, with Jev in its catalog, and `quick`/`standard`/`deep` tiers for the models.
- No router passed on T1–T6, so the remaining steps could at best have shown that the routers fail on the new tasks as well.

## Recommendation for issue #10
- **Keep always-Opus ([ADR 0002](../adr/0002-model-allocation.md)) and add no router to the template now.** Neither Jev nor Haiku is offered.
- **Revisit routing after the `bmad-build-auto` loop has run in CI.** Its telemetry gives the cost baseline that a router would have to beat.
- **Any later router builds on BMAD's `core.models`.** The `router` tier decides, and the `quick`/`standard`/`deep` tiers name the models. A CI step resolves a tier with `_bmad/scripts/resolve_config.py --resolve-models --tier <t>` and passes `--model`. There is no template-specific router config.
- **Before a rerun, fix the test set first.** Label T7–T12 with issues where Sonnet is expected to win, and check whether the router prompt's complexity criteria leave any room for Sonnet at all (finding 2).

## Limits of this spike
- **Only 6 tasks, with one Sonnet label.** The bar's savings and baseline points rest on a single task (T6).
- **The labels come from the earlier spikes.** Those had 1–2 runs per cell, all subagents were forced to the build model, and the fixer's question path did not exist yet. T4's label carries run-to-run variance, since Sonnet passed 1 of 2.
- **T2 and T3 build costs come from one local Opus run each**, not from CI.
- **Scoring calls fixed by the plan:**
  - A wrong Sonnet route counts if it happens in any repeat.
  - Savings use the mean over the repeats.
  - The stability bar is `ceil(n × 10 / 12)`.
- **The routers saw less than they would in production:** no refinement thread. The spike does not measure whether that input helps.
- **Jev publishes no accuracy figures,** and it was reached through a reseller. Its probabilities were checked only against these 6 labels.
- **Standalone triage noise.** The CLI's environment section survived the custom system prompt, so triage reported the missing repository and `CLAUDE.md`. That changed no decision, since every triage also raised other complications.
