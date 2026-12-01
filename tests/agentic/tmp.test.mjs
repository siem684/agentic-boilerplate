import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { tempDir } from "./helpers/tmp.mjs";

const HELPER = pathToFileURL(fileURLToPath(new URL("./helpers/tmp.mjs", import.meta.url))).href;
const TESTS = fileURLToPath(new URL("..", import.meta.url));

// Runs a small test file that makes a temp folder and then passes or fails.
// Returns the folder it made and the run's exit status.
function runFixture(fail) {
  const dir = tempDir("tmp-helper-fixture-");
  const file = join(dir, "fixture.test.mjs");
  writeFileSync(
    file,
    `import { test } from "node:test";
import { writeFileSync } from "node:fs";
import { tempDir } from ${JSON.stringify(HELPER)};
test("makes a temp folder", () => {
  const made = tempDir("tmp-helper-made-");
  writeFileSync(${JSON.stringify(join(dir, "made.txt"))}, made);
  if (${fail}) throw new Error("fails on purpose");
});
`
  );
  const r = spawnSync(process.execPath, [file], { encoding: "utf8" });
  return { made: readFileSync(join(dir, "made.txt"), "utf8"), status: r.status };
}

test("tempDir removes its folders after a passing test file", () => {
  const { made, status } = runFixture(false);
  assert.equal(status, 0);
  assert.equal(existsSync(made), false, made);
});

test("tempDir removes its folders after a failing test", () => {
  const { made, status } = runFixture(true);
  assert.equal(status, 1);
  assert.equal(existsSync(made), false, made);
});

test("no test file makes temp folders without the tempDir helper", () => {
  const direct = new RegExp("mkdtemp" + "Sync\\s*\\(");
  const offenders = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".mjs") && direct.test(readFileSync(p, "utf8"))) offenders.push(relative(TESTS, p));
    }
  };
  walk(TESTS);
  assert.deepEqual(offenders.filter((f) => !f.endsWith(join("helpers", "tmp.mjs"))), []);
});
