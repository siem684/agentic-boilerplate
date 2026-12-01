// Temp folders for tests. Every test file makes them through tempDir, so they are
// removed when the file's tests finish, whether they pass or fail. Keep the prefixes
// distinct per file, so a leftover still shows where it came from.
import { after } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const made = [];

// Registered once per test file (each file runs in its own process).
after(() => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});

export function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}
