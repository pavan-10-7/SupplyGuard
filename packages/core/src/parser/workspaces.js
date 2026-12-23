import { posix } from "node:path";
import { textsIn } from "../values.js";

const normalize = (path) => posix.normalize(path).replace(/\/$/, "");

/** Supports the `*` and `**` wildcards used in npm workspace patterns. */
function toRegExp(pattern) {
  const source = normalize(pattern)
    .split(/(\*\*|\*)/)
    .map((part) => {
      if (part === "**") return ".*";
      return part === "*" ? "[^/]*" : part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("");
  return new RegExp(`^${source}$`);
}

/** Returns a function telling whether a lockfile path is the project root or one of its workspaces. */
export function createProjectCodeMatcher({ workspaces }) {
  const patterns = textsIn(Array.isArray(workspaces) ? workspaces : workspaces?.packages).map(toRegExp);
  return (path) => path === "" || patterns.some((pattern) => pattern.test(path));
}
