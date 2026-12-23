import { readdir } from "node:fs/promises";
import { extname, join, posix } from "node:path";

const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx"]);
const IGNORED_DIRECTORIES = new Set(["node_modules", ".git", "dist", "build", "coverage", ".next"]);

const toWarning = (file, error) => ({
  file,
  message: `Cannot be read (${error.code ?? error.message})`,
});

/**
 * Lists source files as sorted, forward-slash paths relative to the project.
 * Symbolic links are not followed, so the scan stays inside the project.
 */
export async function findSourceFiles(projectPath, directory = "") {
  let entries;
  try {
    entries = await readdir(join(projectPath, directory), { withFileTypes: true });
  } catch (error) {
    return { files: [], warnings: [toWarning(directory || ".", error)] };
  }

  const files = entries
    .filter((entry) => entry.isFile() && SOURCE_EXTENSIONS.has(extname(entry.name)))
    .map((entry) => posix.join(directory, entry.name));
  const nested = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory() && !IGNORED_DIRECTORIES.has(entry.name))
      .map((entry) => findSourceFiles(projectPath, posix.join(directory, entry.name)))
  );

  return {
    files: [...files, ...nested.flatMap((result) => result.files)].sort(),
    warnings: nested.flatMap((result) => result.warnings),
  };
}
