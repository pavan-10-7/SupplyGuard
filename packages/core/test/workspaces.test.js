import test from "node:test";
import assert from "node:assert/strict";
import { createProjectCodeMatcher } from "../src/parser/workspaces.js";

const cases = [
  ["packages/*", "packages/a", true],
  ["packages/*", "packages/a/b", false],
  ["packages/*", "packages/a/node_modules/b", false],
  ["./packages/*/", "packages/a", true],
  ["packages/**", "packages/a/b", true],
  ["packages/*/lib-*", "packages/a/lib-x", true],
  ["packages/*/lib-*", "packages/a/x", false],
  ["packages/a", "packages/a", true],
  ["packages/a", "packages/ab", false],
  ["pack.ges/*", "packages/a", false],
  ["*a*b", "aab", true],
];

for (const [pattern, path, expected] of cases) {
  test(`${pattern} ${expected ? "matches" : "does not match"} ${path}`, () => {
    assert.equal(createProjectCodeMatcher({ workspaces: [pattern] })(path), expected);
  });
}

test("a crafted pattern does not take exponential time", { timeout: 2000 }, () => {
  const matches = createProjectCodeMatcher({ workspaces: [`${"*a".repeat(30)}b`] });

  assert.equal(matches("a".repeat(5000)), false);
});
