import { lstat, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { ScanError } from "../errors/index.js";
import { isObject, isOptionalText, textOrNull } from "../values.js";

const SUPPORTED_LOCKFILE_VERSIONS = [2, 3];
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const TEXT_FIELDS = ["name", "version", "resolved"];
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

async function assertDirectory(projectPath) {
  let stats;
  try {
    stats = await stat(projectPath);
  } catch (cause) {
    const isMissing = cause.code === "ENOENT";
    throw new ScanError(
      isMissing ? "PROJECT_NOT_FOUND" : "PROJECT_UNREADABLE",
      isMissing ? "Project path does not exist" : `Project path cannot be read (${cause.code})`,
      { cause }
    );
  }
  if (!stats.isDirectory()) {
    throw new ScanError("PROJECT_NOT_DIRECTORY", "Project path is not a directory");
  }
}

/** Reads a regular file. Links are refused because a scanned project may be untrusted. */
async function readRegularFile(projectPath, fileName) {
  const path = join(projectPath, fileName);
  try {
    const stats = await lstat(path);
    if (!stats.isFile()) throw new ScanError("FILE_UNREADABLE", `${fileName} is not a regular file`);
    if (stats.size > MAX_FILE_BYTES) throw new ScanError("FILE_UNREADABLE", `${fileName} is too large`);
    return await readFile(path, "utf8");
  } catch (cause) {
    if (cause instanceof ScanError) throw cause;
    const isMissing = cause.code === "ENOENT";
    throw new ScanError(
      isMissing ? "FILE_NOT_FOUND" : "FILE_UNREADABLE",
      isMissing ? `${fileName} was not found in the project` : `${fileName} cannot be read (${cause.code})`,
      { cause }
    );
  }
}

async function readJson(projectPath, fileName) {
  const content = await readRegularFile(projectPath, fileName);

  let value;
  try {
    value = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch (cause) {
    // The parser's own message quotes file contents, so only its position is repeated.
    const position = /line \d+ column \d+/.exec(cause.message)?.[0];
    throw new ScanError("INVALID_JSON", `${fileName} is not valid JSON${position ? ` (${position})` : ""}`, { cause });
  }
  if (!isObject(value)) {
    throw new ScanError("INVALID_JSON", `${fileName} must contain a JSON object`);
  }
  return value;
}

const isValidEntry = (entry) =>
  isObject(entry) &&
  TEXT_FIELDS.every((field) => isOptionalText(entry[field])) &&
  DEPENDENCY_FIELDS.every((field) => entry[field] === undefined || isObject(entry[field]));

function assertValidLockfile({ lockfileVersion, packages }) {
  if (!SUPPORTED_LOCKFILE_VERSIONS.includes(lockfileVersion) || !isObject(packages)) {
    const found = Number.isInteger(lockfileVersion) ? lockfileVersion : "unknown";
    throw new ScanError(
      "UNSUPPORTED_LOCKFILE",
      `package-lock.json must use lockfile version ${SUPPORTED_LOCKFILE_VERSIONS.join(" or ")} ` +
        `with a "packages" section (found version ${found})`
    );
  }
  if (!Object.hasOwn(packages, "")) {
    throw new ScanError("INVALID_LOCKFILE", "package-lock.json has no entry for the project itself");
  }
  const invalidPath = Object.keys(packages).find((path) => !isValidEntry(packages[path]));
  if (invalidPath !== undefined) {
    throw new ScanError("INVALID_LOCKFILE", `package-lock.json has an invalid entry for "${invalidPath}"`);
  }
}

export async function readProject(projectPath) {
  await assertDirectory(projectPath);
  const manifest = await readJson(projectPath, "package.json");
  const lockfile = await readJson(projectPath, "package-lock.json");
  assertValidLockfile(lockfile);

  return {
    project: {
      name: textOrNull(manifest.name) ?? textOrNull(lockfile.name),
      version: textOrNull(manifest.version) ?? textOrNull(lockfile.version),
      lockfileVersion: lockfile.lockfileVersion,
    },
    packages: lockfile.packages,
  };
}
