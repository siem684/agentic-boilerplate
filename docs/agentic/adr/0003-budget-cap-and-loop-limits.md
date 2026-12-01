# 0003. Budget cap and loop limits

- Status: accepted. Updated for BMAD v7 (#30): BMAD sets the limit inside a run, the template keeps the bounds around it.

## Decision
- Every job sets `--max-turns` and `timeout-minutes`.
- A telemetry step compares cost with the repository variable `MAX_COST_USD_DEV` (or `MAX_COST_USD_REVIEW` for the review) after the run has finished; on overrun the job fails and posts a summary comment. This is an alert, not a hard stop: it cannot interrupt spending, and `0` disables it. The hard bounds are `--max-turns` and `timeout-minutes`.
- **Inside a run, BMAD's limit applies.** `bmad-build-auto` reviews its own diff, patches and re-verifies for at most five review rounds, then stops with a status in its plan. The template adds no fix loop of its own inside a run.
- **Across runs, the automated review gets at most one fix round.** The workflow counts earlier `<!-- claude-review -->` comments, and only the first review asks `@claude` to fix.

## Consequences
- Worst-case cost per issue is bounded by turns and time; the cost variable only reports overruns.
- The defaults (40 turns, 45 minutes and $5 for a build; 20 turns, 15 minutes and $1 for a review) were set for the template's earlier loop of small subagents. A `bmad-build-auto` run plans, implements and reviews with lens subagents, and a `bmad-code-review` run starts several lenses. Re-measure the defaults from the first integrated runs' telemetry and set them from that.
- Caps are tuned from telemetry in each project.

## Alternatives
- A hard cost stop: not what was chosen: the check runs after the run has finished and cannot interrupt spending, so the cap alerts and the turn and time limits are the hard bounds.
- **The template's own fix loop (at most 2 fixer rounds, the first version of this ADR):** replaced by BMAD's review rounds inside `bmad-build-auto`, under the rule that BMAD wins where it overlaps with the template.
- Other limits than one automated review round across runs: not recorded.
