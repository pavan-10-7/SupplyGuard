import dagre from "@dagrejs/dagre";

export const MAX_GRAPH_NODES = 150;
const NODE_SIZE = { width: 200, height: 48 };

/** Ids to draw, most relevant first, before the size limit is applied. */
function selectIds({ report, index, mode, query }) {
  const isVulnerable = ({ id }) => index.getVulnerabilities(id).length > 0;
  const needle = query.trim().toLowerCase();

  const matches = report.dependencies.filter(({ name }) => needle === "" || name.toLowerCase().includes(needle));
  const starts = mode === "vulnerable" ? matches.filter(isVulnerable) : matches;

  // Whole paths are added together so a drawn package keeps its route to the project.
  const withPaths = [...starts]
    .sort((a, b) => isVulnerable(b) - isVulnerable(a) || (a.depth ?? Infinity) - (b.depth ?? Infinity))
    .flatMap((dependency) => [...(dependency.paths[0] ?? []), dependency.id]);
  return [...new Set(withPaths)];
}

function layout(ids, edges) {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: "LR", nodesep: 14, ranksep: 64 });
  graph.setDefaultEdgeLabel(() => ({}));
  ids.forEach((id) => graph.setNode(id, { ...NODE_SIZE }));
  edges.forEach(({ source, target }) => graph.setEdge(source, target));
  dagre.layout(graph);

  return new Map(
    ids.map((id) => {
      const { x, y } = graph.node(id);
      return [id, { x: x - NODE_SIZE.width / 2, y: y - NODE_SIZE.height / 2 }];
    })
  );
}

/** Builds positioned nodes and edges, limited to MAX_GRAPH_NODES. */
export function buildGraph({ report, index, mode, query = "" }) {
  const selected = selectIds({ report, index, mode, query });
  const ids = selected.slice(0, MAX_GRAPH_NODES);
  const visible = new Set(ids);

  const edges = ids.flatMap((id) =>
    index
      .getDependency(id)
      .dependsOn.filter((child) => visible.has(child))
      .map((child) => ({ id: `${id}>${child}`, source: id, target: child }))
  );
  const positions = layout(ids, edges);

  const nodes = ids.map((id) => {
    const dependency = index.getDependency(id);
    const findings = index.getFindings(id);
    return {
      id,
      position: positions.get(id),
      ...NODE_SIZE,
      type: "package",
      data: { dependency, topFinding: findings[0], findingCount: findings.length },
    };
  });

  return { nodes, edges, hiddenCount: selected.length - ids.length };
}
