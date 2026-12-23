const MAX_STORED_PATHS = 10;
const MAX_PATH_LENGTH = 100;

/** Breadth-first search recording each reachable id's parent and depth on a shortest path. */
function searchFrom(startId, dependsOn) {
  const found = new Map([[startId, { parent: null, depth: 1 }]]);
  const queue = [startId];

  for (const id of queue) {
    const depth = found.get(id).depth + 1;
    for (const child of dependsOn.get(id)) {
      if (found.has(child)) continue;
      found.set(child, { parent: id, depth });
      queue.push(child);
    }
  }
  return found;
}

function buildPath(id, found) {
  const path = [];
  for (let current = id; current !== null; current = found.get(current).parent) path.push(current);
  return path.reverse();
}

function addPath(paths, id, found) {
  const { depth } = found.get(id);
  const isFull = paths.length === MAX_STORED_PATHS;
  if (depth > MAX_PATH_LENGTH || (isFull && depth >= paths.at(-1).length)) return paths;

  const position = paths.findIndex((path) => path.length > depth);
  const index = position === -1 ? paths.length : position;
  const inserted = [...paths.slice(0, index), buildPath(id, found), ...paths.slice(index)];
  return inserted.slice(0, MAX_STORED_PATHS);
}

/**
 * For each package reachable from a direct dependency: its depth, how many
 * direct dependencies lead to it, and the shortest path through each of them.
 * Stored paths are limited while searching, because a crafted or very dense
 * graph would otherwise exhaust memory.
 */
export function findExposure(directIds, dependsOn) {
  const exposure = new Map();

  for (const directId of directIds) {
    const found = searchFrom(directId, dependsOn);
    for (const [id, { depth }] of found) {
      const current = exposure.get(id) ?? { depth: Infinity, pathCount: 0, paths: [] };
      exposure.set(id, {
        depth: Math.min(current.depth, depth),
        pathCount: current.pathCount + 1,
        paths: addPath(current.paths, id, found),
      });
    }
  }
  return exposure;
}
