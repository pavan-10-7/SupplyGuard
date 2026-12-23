import { posix } from "node:path";
import { textsIn } from "../values.js";

const normalize = (path) => posix.normalize(path).replace(/\/$/, "");

/** Adds every position a wildcard can reach. `*` stops at a slash and `**` does not. */
function extendPositions(positions, wildcard, path) {
  const extended = new Set();
  let isMatching = false;
  for (let position = 0; position <= path.length; position += 1) {
    isMatching ||= positions.has(position);
    if (isMatching) extended.add(position);
    if (wildcard === "*" && path[position] === "/") isMatching = false;
  }
  return extended;
}

/**
 * Supports the `*` and `**` wildcards used in npm workspace patterns. Tracks all possible
 * positions at once, because a regular expression could be made to backtrack for hours.
 */
function matchesPattern(parts, path) {
  let positions = new Set([0]);
  for (const part of parts) {
    positions = part.startsWith("*")
      ? extendPositions(positions, part, path)
      : new Set([...positions].filter((start) => path.startsWith(part, start)).map((start) => start + part.length));
  }
  return positions.has(path.length);
}

/** Returns a function telling whether a lockfile path is the project root or one of its workspaces. */
export function createProjectCodeMatcher({ workspaces }) {
  const patterns = textsIn(Array.isArray(workspaces) ? workspaces : workspaces?.packages).map((pattern) =>
    normalize(pattern).split(/(\*\*|\*)/).filter(Boolean)
  );
  return (path) => path === "" || patterns.some((parts) => matchesPattern(parts, path));
}
