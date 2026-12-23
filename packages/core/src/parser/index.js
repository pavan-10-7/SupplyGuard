
import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Extract package name from an npm node_modules location.
 * Supports scoped packages.
 */
function getPackageName(location, metadata = {}) {
  if (metadata.name) return metadata.name;

  const parts = location.split("/");
  const index = parts.lastIndexOf("node_modules");

  if (index === -1 || !parts[index + 1]) return null;

  const first = parts[index + 1];

  if (first.startsWith("@")) {
    return `${first}/${parts[index + 2]}`;
  }

  return first;
}

/**
 * Resolve a dependency from the location of its parent package.
 * Follows Node.js node_modules lookup order.
 */
function resolveDependency(parentLocation, dependencyName, packages) {
  let current = parentLocation;

  while (true) {
    const candidate = current
      ? `${current}/node_modules/${dependencyName}`
      : `node_modules/${dependencyName}`;

    if (packages.has(candidate)) return candidate;

    if (!current) break;

    const lastSlash = current.lastIndexOf("/");
    current = lastSlash === -1 ? "" : current.slice(0, lastSlash);
  }

  return null;
}

export async function parseLockfile(projectPath) {
  const absolutePath = path.resolve(projectPath);

  const lockfilePath = path.join(absolutePath, "package-lock.json");
  const packageJsonPath = path.join(absolutePath, "package.json");

  let lockfile;
  let packageJson;

  try {
    [lockfile, packageJson] = await Promise.all([
      readFile(lockfilePath, "utf8").then(JSON.parse),
      readFile(packageJsonPath, "utf8").then(JSON.parse),
    ]);
  } catch (error) {
    throw new Error(
      `Unable to read project manifest or lockfile at ${absolutePath}: ${error.message}`
    );
  }

  if (![2, 3].includes(lockfile.lockfileVersion)) {
    throw new Error(
      `Unsupported package-lock version: ${lockfile.lockfileVersion}. SupplyGuard supports versions 2 and 3.`
    );
  }

  if (!lockfile.packages || typeof lockfile.packages !== "object") {
    throw new Error("Invalid package-lock.json: missing packages map.");
  }

  const packageEntries = new Map(
    Object.entries(lockfile.packages).filter(
      ([location, metadata]) =>
        location !== "" &&
        location.includes("node_modules/") &&
        metadata &&
        typeof metadata.version === "string"
    )
  );

  const rootDependencies = {
    ...(packageJson.dependencies || {}),
    ...(packageJson.devDependencies || {}),
    ...(packageJson.optionalDependencies || {}),
  };

  const directNames = new Set(Object.keys(rootDependencies));

  const directLocations = new Set();

  for (const name of directNames) {
    const location = `node_modules/${name}`;

    if (packageEntries.has(location)) {
      directLocations.add(location);
    }
  }

  // Build relationships between installed package locations.
  const locationEdges = new Map();

  for (const [location, metadata] of packageEntries) {
    const dependencies = {
      ...(metadata.dependencies || {}),
      ...(metadata.optionalDependencies || {}),
    };

    const resolvedLocations = [];

    for (const dependencyName of Object.keys(dependencies)) {
      const resolved = resolveDependency(
        location,
        dependencyName,
        packageEntries
      );

      if (resolved) resolvedLocations.push(resolved);
    }

    locationEdges.set(location, resolvedLocations);
  }

  // Calculate minimum dependency depth and root-to-package paths.
  const depthByLocation = new Map();
  const pathsByLocation = new Map();
  const queue = [];

  for (const location of directLocations) {
    queue.push({
      location,
      depth: 1,
      path: [location],
    });
  }

  while (queue.length > 0) {
    const current = queue.shift();
    const { location, depth, path: currentPath } = current;

    const previousDepth = depthByLocation.get(location);

    if (previousDepth !== undefined && previousDepth < depth) {
      continue;
    }

    if (previousDepth === undefined || depth < previousDepth) {
      depthByLocation.set(location, depth);
    }

    if (!pathsByLocation.has(location)) {
      pathsByLocation.set(location, []);
    }

    const existingPaths = pathsByLocation.get(location);

    const pathExists = existingPaths.some(
      (existing) => existing.join("->") === currentPath.join("->")
    );

    if (!pathExists && existingPaths.length < 100) {
      existingPaths.push(currentPath);
    }

    if (currentPath.length > 100) continue;

    for (const child of locationEdges.get(location) || []) {
      if (currentPath.includes(child)) continue;

      queue.push({
        location: child,
        depth: depth + 1,
        path: [...currentPath, child],
      });
    }
  }

  // Merge identical name@version packages into logical dependencies.
  const dependencyMap = new Map();

  for (const [location, metadata] of packageEntries) {
    const name = getPackageName(location, metadata);

    if (!name) continue;

    const version = metadata.version;
    const id = `${name}@${version}`;

    if (!dependencyMap.has(id)) {
      dependencyMap.set(id, {
        id,
        name,
        version,
        direct: false,
        dev: true,
        depth: null,
        dependsOn: new Set(),
        dependedOnBy: new Set(),
        paths: [],
      });
    }

    const dependency = dependencyMap.get(id);

    if (directLocations.has(location)) {
      dependency.direct = true;
    }

    // A package is considered dev-only only if all its locations are dev.
    dependency.dev = dependency.dev && metadata.dev === true;

    const depth = depthByLocation.get(location);

    if (depth !== undefined) {
      dependency.depth =
        dependency.depth === null
          ? depth
          : Math.min(dependency.depth, depth);
    }

    for (const locationPath of pathsByLocation.get(location) || []) {
      const idPath = locationPath.map((item) => {
        const entry = packageEntries.get(item);
        const packageName = getPackageName(item, entry);
        return `${packageName}@${entry.version}`;
      });

      if (
        !dependency.paths.some(
          (existing) => existing.join("->") === idPath.join("->")
        )
      ) {
        dependency.paths.push(idPath);
      }
    }
  }

  // Build relationships using the merged logical dependency IDs.
  for (const [parentLocation, children] of locationEdges) {
    const parentMetadata = packageEntries.get(parentLocation);
    const parentName = getPackageName(parentLocation, parentMetadata);
    const parentId = `${parentName}@${parentMetadata.version}`;

    for (const childLocation of children) {
      const childMetadata = packageEntries.get(childLocation);
      const childName = getPackageName(childLocation, childMetadata);
      const childId = `${childName}@${childMetadata.version}`;

      if (parentId === childId) continue;

      const parent = dependencyMap.get(parentId);
      const child = dependencyMap.get(childId);

      if (!parent || !child) continue;

      parent.dependsOn.add(childId);
      child.dependedOnBy.add(parentId);
    }
  }

  const dependencies = Array.from(dependencyMap.values())
    .map((dependency) => ({
      ...dependency,
      depth: dependency.depth ?? -1,
      dependsOn: [...dependency.dependsOn],
      dependedOnBy: [...dependency.dependedOnBy],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const rootMetadata = lockfile.packages[""] || {};

  const project = {
    name: packageJson.name || rootMetadata.name || "unknown",
    version: packageJson.version || rootMetadata.version || "unknown",
    lockfileVersion: lockfile.lockfileVersion,
  };

  return {
    project,
    dependencies,
  };
}
