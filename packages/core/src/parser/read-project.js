import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { ScanError } from "../errors/index.js";

const SUPPORTED_LOCKFILE_VERSIONS = [2, 3];

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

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

async function readJson(projectPath, fileName) {
  let content;
  try {
    content = await readFile(join(projectPath, fileName), "utf8");
  } catch (cause) {
    const isMissing = cause.code === "ENOENT";
    throw new ScanError(
      isMissing ? "FILE_NOT_FOUND" : "FILE_UNREADABLE",
      isMissing ? `${fileName} was not found in the project` : `${fileName} cannot be read (${cause.code})`,
      { cause }
    );
  }

  let value;
  try {
    value = JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch (cause) {
    throw new ScanError("INVALID_JSON", `${fileName} is not valid JSON: ${cause.message}`, { cause });
  }
  if (!isObject(value)) {
    throw new ScanError("INVALID_JSON", `${fileName} must contain a JSON object`);
  }
  return value;
}

export async function readProject(projectPath) {
  await assertDirectory(projectPath);
  const manifest = await readJson(projectPath, "package.json");
  const lockfile = await readJson(projectPath, "package-lock.json");

  const { lockfileVersion, packages } = lockfile;
  if (!SUPPORTED_LOCKFILE_VERSIONS.includes(lockfileVersion) || !isObject(packages)) {
    throw new ScanError(
      "UNSUPPORTED_LOCKFILE",
      `package-lock.json must use lockfile version ${SUPPORTED_LOCKFILE_VERSIONS.join(" or ")} ` +
        `with a "packages" section (found version ${lockfileVersion ?? "unknown"})`
    );
  }

  return {
    project: {
      name: manifest.name ?? lockfile.name ?? null,
      version: manifest.version ?? lockfile.version ?? null,
      lockfileVersion,
    },
    packages,
  };
}
