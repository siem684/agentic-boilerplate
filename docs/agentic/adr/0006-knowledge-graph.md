# 0006. Knowledge graph

- Status: accepted

## Decision
`graphify-out/` is committed. Input is limited to source, tests, scripts, docs and `CLAUDE.md`; `.claude/skills`, `.agents/` (BMAD v7's skill files when an install links them) and `_bmad*` are excluded. `CLAUDE.md`'s Knowledge graph section tells every session to use the graph first when `graphify-out/` exists, then read files selectively. The graph is refreshed with `graphify --update` after merges, in commits separate from feature PRs.

## Consequences
- Less context spent on exploration.
- Graph commits add diff noise, hence the separate PRs.

## Alternatives
Not recorded. The ADR records how the graph is used, not the other ways to give agents context.
