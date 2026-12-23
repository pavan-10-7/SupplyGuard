import { access, readdir, realpath } from "node:fs/promises";
import { dirname, join } from "node:path";

const exists = (path) => access(path).then(() => true, () => false);

/** Lists a folder's visible subfolders so a project can be picked in the browser. */
export async function listFolder(path) {
  const root = await realpath(path);
  const entries = await readdir(root, { withFileTypes: true });
  const folders = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules")
    .map(({ name }) => ({ name, path: join(root, name) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const parent = dirname(root);
  return {
    path: root,
    parent: parent === root ? null : parent,
    isProject: await exists(join(root, "package-lock.json")),
    folders: await Promise.all(
      folders.map(async (folder) => ({ ...folder, isProject: await exists(join(folder.path, "package-lock.json")) }))
    ),
  };
}
