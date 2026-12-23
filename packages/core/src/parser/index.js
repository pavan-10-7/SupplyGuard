import { readProject } from "./read-project.js";
import { resolvePackagePath } from "./resolve.js";
import { findExposurePaths } from "./paths.js";

const NODE_MODULES = "node_modules/";
const MAX_STORED_PATHS = 10;

const isInstalledPackage = (path, entry) => path.includes(NODE_MODULES) && !entry.link;
const isLocalPackage = (path) => !path.includes(NODE_MODULES);

function getPackageName(path, entry) {
  return entry.name ?? path.slice(path.lastIndexOf(NODE_MODULES) + NODE_MODULES.length);
}

function getDeclaredNames(entry, isLocal) {
  return Object.keys({
    ...entry.dependencies,
    ...entry.optionalDependencies,
    ...entry.peerDependencies,
    ...(isLocal ? entry.devDependencies : {}),
  });
}

/** Installed packages that `path` depends on. Links to local packages are not included. */
function getInstalledDependencies(packages, path) {
  const hasPackage = (key) => Object.hasOwn(packages, key);

  const resolved = getDeclaredNames(packages[path], isLocalPackage(path))
    .map((name) => resolvePackagePath(hasPackage, path, name))
    .filter((key) => key !== null && isInstalledPackage(key, packages[key]));

  return [...new Set(resolved)].sort();
}

function invertEdges(dependsOn) {
  const dependedOnBy = new Map([...dependsOn.keys()].map((id) => [id, []]));
  for (const [id, children] of dependsOn) {
    for (const child of children) dependedOnBy.get(child).push(id);
  }
  return dependedOnBy;
}

function createDependency({ id, entry, directIds, dependsOn, dependedOnBy, paths }) {
  return {
    id,
    name: getPackageName(id, entry),
    version: entry.version ?? null,
    direct: directIds.has(id),
    dev: Boolean(entry.dev || entry.devOptional),
    optional: Boolean(entry.optional || entry.devOptional),
    reachable: paths.length > 0,
    depth: paths[0]?.length ?? null,
    dependsOn: dependsOn.get(id),
    dependedOnBy: dependedOnBy.get(id),
    paths: paths.slice(0, MAX_STORED_PATHS),
    pathCount: paths.length,
  };
}

/** Reads a project's package-lock.json (v2 or v3) into a dependency graph. */
export async function parseLockfile(projectPath) {
  const { project, packages } = await readProject(projectPath);

  const ids = Object.keys(packages).filter((path) => isInstalledPackage(path, packages[path])).sort();
  const dependsOn = new Map(ids.map((id) => [id, getInstalledDependencies(packages, id)]));
  const dependedOnBy = invertEdges(dependsOn);

  // The root and any workspace packages are the project's own code.
  const localPaths = Object.keys(packages).filter(isLocalPackage);
  const directIds = new Set(localPaths.flatMap((path) => getInstalledDependencies(packages, path)));
  const exposurePaths = findExposurePaths([...directIds].sort(), dependsOn);

  const dependencies = ids.map((id) =>
    createDependency({
      id,
      entry: packages[id],
      directIds,
      dependsOn,
      dependedOnBy,
      paths: exposurePaths.get(id) ?? [],
    })
  );

  return { project, dependencies };
}
