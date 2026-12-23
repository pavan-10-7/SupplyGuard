import { readFile, stat } from "node:fs/promises";
import { join, posix } from "node:path";
import { resolvePackagePath } from "../parser/resolve.js";
import { findSourceFiles } from "./files.js";
import { findPackageReferences } from "./references.js";

// Larger files are almost always generated, and parsing them can exhaust memory.
const MAX_SOURCE_BYTES = 1_000_000;

async function analyzeFile(projectPath, file) {
  const path = join(projectPath, file);
  let source;
  try {
    if ((await stat(path)).size > MAX_SOURCE_BYTES) {
      return { file, warning: { file, message: "Skipped because it is larger than 1 MB" } };
    }
    source = await readFile(path, "utf8");
  } catch (error) {
    // The system's own message contains the absolute path, so only its code is reported.
    return { file, warning: { file, message: `Cannot be read (${error.code})` } };
  }

  try {
    return { file, references: findPackageReferences(source, file) };
  } catch (error) {
    return { file, warning: { file, message: `Cannot be analyzed: ${error.message}` } };
  }
}

function groupEvidence(analyzedFiles, dependencies) {
  const ids = new Set(dependencies.map(({ id }) => id));
  const evidenceById = new Map();

  for (const { file, references } of analyzedFiles) {
    for (const { packageName, line, kind } of references) {
      const id = resolvePackagePath((path) => ids.has(path), posix.dirname(file), packageName);
      if (id === null) continue;
      const evidence = evidenceById.get(id) ?? [];
      evidence.push({ file, line, kind });
      evidenceById.set(id, evidence);
    }
  }
  return evidenceById;
}

function getScanStatus(analyzedCount, warningCount) {
  if (warningCount === 0) return analyzedCount === 0 ? "no-source" : "success";
  return analyzedCount === 0 ? "failed" : "partial";
}

/** A package is only called unused when every source file was analyzed. */
function getUsageStatus(evidence, dependency, scanStatus) {
  if (evidence.length > 0) return "used";
  if (scanStatus !== "success") return "unknown";
  return dependency.direct ? "unused" : "not-detected";
}

/**
 * Finds static references to installed packages in the project's own source.
 * This is not reachability analysis: see docs/methodology.md for its limits.
 */
export async function analyzeUsage(projectPath, dependencies) {
  const { files, warnings: directoryWarnings } = await findSourceFiles(projectPath);

  const results = [];
  for (const file of files) results.push(await analyzeFile(projectPath, file));

  const analyzedFiles = results.filter(({ warning }) => !warning);
  const fileWarnings = results.flatMap(({ warning }) => (warning ? [warning] : []));
  const warnings = [...directoryWarnings, ...fileWarnings];
  const status = getScanStatus(analyzedFiles.length, warnings.length);
  const evidenceById = groupEvidence(analyzedFiles, dependencies);

  const usage = dependencies.map((dependency) => {
    const evidence = evidenceById.get(dependency.id) ?? [];
    return {
      dependencyId: dependency.id,
      packageName: dependency.name,
      status: getUsageStatus(evidence, dependency, status),
      usageCount: evidence.length,
      evidence,
    };
  });

  return {
    usage,
    scan: {
      status,
      filesAnalyzed: analyzedFiles.length,
      filesSkipped: fileWarnings.length,
      warnings,
    },
  };
}
