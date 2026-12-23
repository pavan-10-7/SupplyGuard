import { posix } from "node:path";

/**
 * Finds the lockfile key a package name resolves to from `fromPath`, using
 * Node's rule of checking node_modules in each parent folder in turn.
 */
export function resolvePackagePath(hasPackage, fromPath, packageName) {
  let directory = fromPath;

  while (true) {
    const candidate = posix.join(directory, "node_modules", packageName);
    if (hasPackage(candidate)) return candidate;
    if (directory === "" || directory === ".") return null;

    const parent = posix.dirname(directory);
    directory = parent === "." || parent === directory ? "" : parent;
  }
}
