import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const META_SUFFIX = ".meta.json";
const LEVELS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export const isScanId = (id) => typeof id === "string" && ID_PATTERN.test(id);

const countLevels = (findings) =>
  Object.fromEntries(
    LEVELS.map((level) => [level, findings.filter(({ riskLevel }) => riskLevel === level).length])
  );

function createMeta(id, projectPath, report) {
  return {
    id,
    projectPath,
    projectName: report.project.name,
    projectVersion: report.project.version,
    scannedAt: report.project.scannedAt,
    summary: report.summary,
    levels: countLevels(report.findings),
    findingIds: report.findings.map(({ findingId }) => findingId),
  };
}

/** Writes to a temporary name first, so an interrupted save never looks like a finished one. */
async function writeAtomically(path, value) {
  const temporaryPath = `${path}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(value), { mode: 0o600 });
  await rename(temporaryPath, path);
}

/**
 * Scan history as JSON files in `directory`. Each scan is a report plus a small
 * `.meta.json` used for listing. The metadata is written last and marks the scan as saved.
 */
export function createScanStore(directory) {
  const reportPath = (id) => join(directory, `${id}.json`);
  const metaPath = (id) => join(directory, `${id}${META_SUFFIX}`);

  async function readMeta(fileName, onSkip) {
    try {
      return JSON.parse(await readFile(join(directory, fileName), "utf8"));
    } catch (error) {
      onSkip(fileName, error);
      return null;
    }
  }

  return {
    async save(projectPath, report) {
      const meta = createMeta(randomUUID(), projectPath, report);
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeAtomically(reportPath(meta.id), report);
      await writeAtomically(metaPath(meta.id), meta);
      return meta;
    },

    /** Newest first. Unreadable entries are reported through `onSkip` instead of hiding the rest. */
    async list(onSkip = () => {}) {
      let names;
      try {
        names = await readdir(directory);
      } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
      }
      const metas = await Promise.all(
        names.filter((name) => name.endsWith(META_SUFFIX)).map((name) => readMeta(name, onSkip))
      );
      return metas.filter(Boolean).sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
    },

    /** Resolves to the report, or null when there is no such scan. */
    async get(id) {
      if (!isScanId(id)) return null;
      try {
        return JSON.parse(await readFile(reportPath(id), "utf8"));
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },

    async remove(id) {
      if (!isScanId(id)) return;
      await rm(metaPath(id), { force: true });
      await rm(reportPath(id), { force: true });
    },
  };
}
