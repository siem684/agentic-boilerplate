import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { actionSteps, agentOf } from "./helpers/workflow-steps.mjs";

const ROOT = new URL("../../", import.meta.url);
const WORKFLOWS = fileURLToPath(new URL(".github/workflows/", ROOT));
const AGENTS = fileURLToPath(new URL(".claude/agents/", ROOT));

test("actionSteps finds the claude-code-action steps and agentOf reads their --agent", () => {
  const yaml = [
    "jobs:",
    "  a:",
    "    steps:",
    "      - uses: actions/checkout@abc",
    "      - uses: anthropics/claude-code-action@abc # v1",
    "        with:",
    "          prompt: |",
    "            - a dash line inside the prompt",
    "          claude_args: |",
    "            --agent one-agent",
    "            --max-turns 5",
    "      - name: Named step",
    "        id: claude",
    "        uses: anthropics/claude-code-action@abc",
    "        with:",
    "          claude_args: --model x",
    "      - name: After",
    "        run: echo --agent not-this-one",
  ].join("\n");
  const steps = actionSteps(yaml);
  assert.equal(steps.length, 2);
  assert.equal(agentOf(steps[0]), "one-agent");
  assert.equal(agentOf(steps[1]), null);
});

test("claude.yml and ci.yml install uv with a SHA-pinned setup-uv (BMAD v7 skills start with `uv run`)", () => {
  for (const file of ["claude.yml", "ci.yml"]) {
    const yaml = readFileSync(WORKFLOWS + file, "utf8");
    assert.match(yaml, /uses: astral-sh\/setup-uv@[0-9a-f]{40}\b/, `${file} has no SHA-pinned astral-sh/setup-uv step`);
  }
});

// The tools a workflow's claude-code-action step allows, from its --allowedTools "..." argument.
const allowedTools = (file) => {
  const m = readFileSync(WORKFLOWS + file, "utf8").match(/--allowedTools "([^"]+)"/);
  assert.ok(m, `${file} has no --allowedTools`);
  return m[1].split(",").map((t) => t.trim());
};

test("claude.yml allows what bmad-build-auto needs: uv run, subagents, skills and read-only git", () => {
  const tools = allowedTools("claude.yml");
  for (const t of ["Bash(uv run:*)", "Agent", "Skill", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git status:*)", "Bash(gh pr view:*)"]) {
    assert.ok(tools.includes(t), `claude.yml --allowedTools lacks ${t}`);
  }
  assert.ok(!tools.some((t) => /merge/.test(t)), "no merge command");
});

// #31: --agent reviewer makes reviewer.md's tools: line the session's tool set, so it must match --allowedTools.
test("the CI review allows what bmad-code-review needs, in ci.yml and in reviewer.md's tools line", () => {
  const tools = allowedTools("ci.yml");
  for (const t of ["Agent", "Skill", "Write", "Edit", "Bash(uv run:*)"]) {
    assert.ok(tools.includes(t), `ci.yml --allowedTools lacks ${t}`);
  }
  assert.ok(!tools.some((t) => /git push|merge/.test(t)), "the review job never pushes or merges");
  const frontmatter = readFileSync(`${AGENTS}reviewer.md`, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/)[1];
  const line = frontmatter.match(/^tools:\s*(.+)$/m);
  assert.ok(line, "reviewer.md has no tools: line");
  const agentTools = line[1].split(",").map((t) => t.trim());
  for (const t of ["Read", "Grep", "Glob", "Bash", "Agent", "Skill", "Write", "Edit"]) {
    assert.ok(agentTools.includes(t), `reviewer.md tools: lacks ${t}`);
  }
});

test("every claude-code-action step in a workflow starts an agent defined in .claude/agents/", () => {
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f))) {
    for (const step of actionSteps(readFileSync(WORKFLOWS + file, "utf8"))) {
      const agent = agentOf(step);
      assert.ok(agent, `${file}: a claude-code-action step has no --agent. Its behaviour would be defined only by an inline prompt; put it in an agent file.`);
      assert.ok(existsSync(`${AGENTS}${agent}.md`), `${file}: --agent ${agent} has no file .claude/agents/${agent}.md`);
    }
  }
});
