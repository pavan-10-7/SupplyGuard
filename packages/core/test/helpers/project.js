import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const fixturePath = (name) =>
  fileURLToPath(new URL(`../../../../fixtures/${name}`, import.meta.url));

/** Writes `files` ({ relativePath: string | object }) to a temp project removed after the test. */
export async function createProject(t, files) {
  const root = await mkdtemp(join(tmpdir(), "supplyguard-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  for (const [name, content] of Object.entries(files)) {
    const file = join(root, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, typeof content === "string" ? content : JSON.stringify(content));
  }
  return root;
}

export const createNpmProject = (t, packages, extraFiles = {}, lockfileVersion = 3) =>
  createProject(t, {
    "package.json": { name: "demo", version: "1.0.0" },
    "package-lock.json": { name: "demo", version: "1.0.0", lockfileVersion, packages },
    ...extraFiles,
  });
