/** Breadth-first search giving each reachable id its parent on a shortest path from `startId`. */
function findParents(startId, dependsOn) {
  const parents = new Map([[startId, null]]);
  const queue = [startId];

  for (const id of queue) {
    for (const child of dependsOn.get(id)) {
      if (parents.has(child)) continue;
      parents.set(child, id);
      queue.push(child);
    }
  }
  return parents;
}

function buildPath(id, parents) {
  const path = [];
  for (let current = id; current !== null; current = parents.get(current)) path.unshift(current);
  return path;
}

/**
 * Shortest path to each package through each direct dependency, shortest first.
 * Listing every possible path would grow exponentially on real projects.
 */
export function findExposurePaths(directIds, dependsOn) {
  const pathsById = new Map();

  for (const directId of directIds) {
    const parents = findParents(directId, dependsOn);
    for (const id of parents.keys()) {
      const paths = pathsById.get(id) ?? [];
      paths.push(buildPath(id, parents));
      pathsById.set(id, paths);
    }
  }

  for (const paths of pathsById.values()) paths.sort((a, b) => a.length - b.length);
  return pathsById;
}
