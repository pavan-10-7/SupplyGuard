import { readProject } from "./read-project.js";
import { resolvePackagePath } from "./resolve.js";
import { findExposure } from "./paths.js";
import { createProjectCodeMatcher } from "./workspaces.js";

const NODE_MODULES = "node_modules/";
const UNREACHABLE = { depth: null, pathCount: 0, paths: [] };

function getDeclaredNames(entry, includeDev) {
  return Object.keys({
    ...entry.dependencies,
    ...entry.optionalDependencies,
    ...entry.peerDependencies,
    ...(includeDev ? entry.devDependencies : {}),
  });
}

/** Wraps the lockfile's packages with the questions the parser asks about them. */
function createLockfileView(packages) {
  const isProjectCode = createProjectCodeMatcher(packages[""]);
  const hasPackage = (path) => Object.hasOwn(packages, path);
  // A link entry points to a folder that has its own entry with the package details.
  const getContentPath = (path) =>
    packages[path].link && hasPackage(packages[path].resolved ?? "") ? packages[path].resolved : path;
  const isInstalled = (path) => path.includes(NODE_MODULES) && !isProjectCode(getContentPath(path));

  const getDependencyIds = (path) => {
    const contentPath = getContentPath(path);
    const resolved = getDeclaredNames(packages[contentPath], isProjectCode(contentPath))
      .map((name) => resolvePackagePath(hasPackage, contentPath, name))
      .filter((id) => id !== null && isInstalled(id));
    return [...new Set(resolved)].sort();
  };

  const paths = Object.keys(packages);
  return {
    ids: paths.filter(isInstalled).sort(),
    projectPaths: paths.filter(isProjectCode),
    getDependencyIds,
    getEntry: (id) => ({ ...packages[getContentPath(id)], isLocal: Boolean(packages[id].link) }),
  };
}

function invertEdges(dependsOn) {
  const dependedOnBy = new Map([...dependsOn.keys()].map((id) => [id, []]));
  for (const [id, children] of dependsOn) {
    for (const child of children) dependedOnBy.get(child).push(id);
  }
  return dependedOnBy;
}

/** Reads a project's package-lock.json (v2 or v3) into a dependency graph. */
export async function parseLockfile(projectPath) {
  const { project, packages } = await readProject(projectPath);
  const lockfile = createLockfileView(packages);

  const dependsOn = new Map(lockfile.ids.map((id) => [id, lockfile.getDependencyIds(id)]));
  const dependedOnBy = invertEdges(dependsOn);
  const directIds = new Set(lockfile.projectPaths.flatMap(lockfile.getDependencyIds));
  const exposure = findExposure([...directIds].sort(), dependsOn);

  const dependencies = lockfile.ids.map((id) => {
    const entry = lockfile.getEntry(id);
    const { depth, pathCount, paths } = exposure.get(id) ?? UNREACHABLE;
    return {
      id,
      name: entry.name ?? id.slice(id.lastIndexOf(NODE_MODULES) + NODE_MODULES.length),
      version: entry.version ?? null,
      local: entry.isLocal,
      direct: directIds.has(id),
      dev: Boolean(entry.dev || entry.devOptional),
      optional: Boolean(entry.optional || entry.devOptional),
      reachable: depth !== null,
      depth,
      dependsOn: dependsOn.get(id),
      dependedOnBy: dependedOnBy.get(id),
      paths,
      pathCount,
    };
  });

  return { project, dependencies };
}
