# Spike: Sonnet and Haiku with the subagent loop (November 2026)

Part of issue #10 (model choice per task). This is the follow-up to the [advisor spike](2026-11-advisor-spike.md). It ran on 2026-11-26 and cost $6.57. The advisor and model-tier spikes together cost $16.49 of the $50 budget.

## Question
The advisor spike left three questions open:

1. **Sonnet with the loop.** The cheap Sonnet passes in the advisor spike skipped the subagent loop. What does Sonnet save once it follows that loop (triage first, then `qa-tester` for the failing test), with no advisor?
2. **Haiku on small issues.** Is Haiku a usable cheaper tier for small, well-defined work?
3. **Large versus judgement.** The only failure on a large issue came from a judgement call around an asset the agent could not reach. Does Sonnet also fail on a second large issue that has no such asset?

No adoption rule was fixed for this spike. It measures, and its results became the labels for the [router spike](2026-11-router-spike.md).

## Method
- **Test set:** five solved issues from the same static portfolio site, named T1–T6 as in the router spike:
  - T1, T2 and T3 are small.
  - T4 is medium (the advisor spike's medium issue).
  - T6 is "large by work": 10 acceptance criteria and no blocked asset, but the merged PR changed only 2 files.
  - T5 (the advisor spike's large issue, with the blocked asset) was not rerun.
- **S:** `claude-dev` on Sonnet, no advisor, with every subagent forced to Sonnet and the loop instruction from the advisor spike in the prompt. Two runs each on T1, T4 and T6.
- **H:** the same as S, on Haiku. Two runs each on T1, T2 and T3.
- **A (Opus reference):** the CI run's telemetry for T1, T4 and T6, as in the advisor spike. T2 and T3 predate the agent harness and have no comparable CI record. For each of them, one local Opus run was made, with the harness's agents, hooks and settings overlaid on the sandbox.
- **Isolation and scoring:** as in the advisor spike. Each run had its own sandbox from the base commit, and `gh`, push and web were blocked. Runs were capped at 40 turns and $6, and ran one at a time. **Green** is the project's self-check. The **oracle** is the merged PR's tests, and every oracle failure was read by hand.

## Results

| Issue | A (Opus) | S (Sonnet + loop) | H (Haiku + loop) |
|---|---|---|---|
| T1 small | CI $0.49, pass | $0.63 pass; $0.46 pass | $0.04 pass; $0.03 pass |
| T2 small | local $0.70, pass | – | $0.09 **partial**; $0.05 **partial** |
| T3 small | local $1.20, pass (by hand) | – | $0.04 pass (by hand), **not committed**; $0.05 pass (by hand) |
| T4 medium | CI $1.82, pass | $1.00 **fail**; $0.92 pass | – |
| T6 large by work | CI $1.70, pass | $0.66 pass; $0.71 pass | – |

All 14 runs were green. Every S and H run followed the loop: triage first, then `qa-tester`.

Mean cost against A:

| Issue | S | H |
|---|---|---|
| T1 | 111% | 6% |
| T2 | – | 10% |
| T3 | – | 4% |
| T4 | 53% | – |
| T6 | 40% | – |

**The misses, read by hand:**
- **T4, S run 1.** The issue asks for one element to be at least twice another's *rendered* width. Sonnet's own test measured `offsetWidth`, which ignores CSS transforms, so the test passed while the requirement did not hold. This is a real miss behind a green check.
- **T2, both H runs.** "Show the hint only once" has two halves: a single pulse, and no replay when the user scrolls or on the page's repeated copies of the section. Run 1 did "once per page" only and kept two and three animation iterations. Run 2 set one iteration, but stopped observing only one copy, so the hint replays on the copies that endless scrolling adds. Opus did both halves.
- **T3, H run 1.** The change was correct and green, but Haiku did not commit it. It believed the shell's spurious exit code (see Limits) and would not trust the HTML validator, which passes.
- **T3, oracle.** A's tests read a file name the issue never asks for, so every run fails them, Opus included. T3 was judged by hand instead: a green self-check, the short text on mobile and the full text on desktop, with tests.

## Findings
1. **With the loop, Sonnet saves on medium and large work, not on small work.** On T4 and T6 it cost 40–53% of Opus and passed 3 of 4 runs. On T1 it cost more than Opus, because the loop's fixed overhead dominates a small change.
2. **Haiku is 10–25 times cheaper on small issues, but only 3 of 6 runs were clean.** Its failures are the expensive kind: one green-but-incomplete change on a two-part requirement, and one correct change it never committed.
3. **Size is not what separates Sonnet from Opus.** Sonnet passed the large-by-work issue twice. Its misses were on a requirement that is easy to get subtly wrong (T4) and, in the advisor spike, on a blocked asset (T5). Both are judgement, and judgement appears at every size: T2 is small and has it too.
4. **Green is not enough to score a run.** Both Sonnet's T4 miss and Haiku's T2 misses passed every check.

## Recommendation for issue #10
- **Split by judgement, not by size.** Sonnet is a reasonable build model for clear medium and large work. Opus is for work that needs judgement or has blocked inputs, and also for small work, where Sonnet saves nothing.
- **Do not use Haiku as an unsupervised build model.** It can still serve as a cheap router or triage model, which the router spike tests.
- **Next measurement:** whether a router can tell these cases apart from the issue text. See the [router spike](2026-11-router-spike.md).

## Limits of this spike
- **The samples are small.** There were 1–2 runs per cell and one Opus reference per issue. T4 passed 1 of 2, so its label carries run-to-run variance.
- **A's references are mixed.** T1, T4 and T6 come from CI, which ran on Linux with `gh` and the PR steps. T2 and T3 come from one local Opus run each.
- **The shell reported exit 1 on every command** in every local run (a Windows cwd quirk of the harness host), Opus included. The CI references ran without it. Opus and Sonnet read past it, while Haiku was affected the most (T3 run 1).
- **A user-level Claude Code mod loaded** in the runs despite project-only settings. Its effect is minor: it adds context, not behaviour.
- **This measures the template's loop as of November 2026** (`claude-dev` with `triage`, `qa-tester` and `fixer`). The BMAD v7 reassessment (#24) replaces that loop with BMAD's `bmad-build-auto`, so the cost ratios may not carry over.
