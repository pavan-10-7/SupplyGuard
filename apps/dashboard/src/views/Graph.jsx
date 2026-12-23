import { useMemo, useState } from "react";
import { Background, Controls, Handle, MarkerType, Position, ReactFlow } from "@xyflow/react";
import { PackageDetails } from "../components/PackageDetails.jsx";
import { getEmptyTitle } from "../components/ScanNotices.jsx";
import { Card, EmptyMessage, LevelMeter, SearchBox, Select } from "../components/ui.jsx";
import { formatPackage } from "../lib/format.js";
import { buildGraph } from "../lib/graph.js";

const MODE_OPTIONS = [["vulnerable", "Vulnerable packages and their paths"], ["all", "All packages"]];

function PackageNode({ data }) {
  const { dependency, topFinding, findingCount, emphasis } = data;
  const border = emphasis === "selected" ? "border-accent ring-2 ring-accent" : emphasis === "path" ? "border-accent" : "border-line-strong";
  return (
    <div className={`flex h-12 w-[200px] items-center gap-2.5 rounded-lg border bg-surface px-3 text-left transition-opacity ${border} ${dependency.direct ? "" : "border-dashed"} ${emphasis === "dimmed" ? "opacity-55" : ""}`}>
      <Handle type="target" position={Position.Left} className="!size-1 !min-w-0 !border-0 !bg-transparent" />
      <LevelMeter level={topFinding?.riskLevel} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-tight font-semibold">{formatPackage(dependency)}</span>
        <span className="block text-xs text-muted">{findingCount > 0 ? `${findingCount} found, top score ${topFinding.riskScore}` : dependency.direct ? "Direct" : "Transitive"}</span>
      </span>
      <Handle type="source" position={Position.Right} className="!size-1 !min-w-0 !border-0 !bg-transparent" />
    </div>
  );
}

const NODE_TYPES = { package: PackageNode };

/** Marks the selected package and its path to the project, and fades the rest. */
function emphasize({ nodes, edges }, selected) {
  if (!selected) return { nodes, edges };
  const path = selected.paths[0] ?? [selected.id];
  const onPath = new Set(path);
  const pathEdges = new Set(path.slice(1).map((id, position) => `${path[position]}>${id}`));

  return {
    nodes: nodes.map((node) => {
      const emphasis = node.id === selected.id ? "selected" : onPath.has(node.id) ? "path" : "dimmed";
      return { ...node, data: { ...node.data, emphasis } };
    }),
    edges: edges.map((edge) =>
      pathEdges.has(edge.id)
        ? { ...edge, zIndex: 1, style: { stroke: "var(--accent)", strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: "var(--accent)" } }
        : { ...edge, style: { opacity: 0.5 } }
    ),
  };
}

export function Graph({ report, index, getUrl, navigate, item }) {
  const [mode, setMode] = useState("vulnerable");
  const [query, setQuery] = useState("");
  const graph = useMemo(() => buildGraph({ report, index, mode, query }), [report, index, mode, query]);
  const selected = item ? index.getDependency(item) : null;
  const { nodes, edges } = useMemo(() => emphasize(graph, selected), [graph, selected]);
  const emptyTitle = mode === "vulnerable" && query === "" ? getEmptyTitle(report, "No vulnerable packages") : "No packages match";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox label="Search packages" value={query} onChange={setQuery} />
        <Select label="Show" value={mode} onChange={setMode} options={MODE_OPTIONS} />
      </div>
      {nodes.length === 0 ? (
        <Card><EmptyMessage title={emptyTitle} /></Card>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:h-[calc(100dvh-17rem)] lg:min-h-[32rem] lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="h-[28rem] lg:h-auto">
            <ReactFlow
              key={`${mode}:${query}`}
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodeClick={(_event, node) => navigate(getUrl("graph", node.id))}
              onPaneClick={() => selected && navigate(getUrl("graph"))}
              nodesDraggable={false}
              nodesConnectable={false}
              minZoom={0.05}
              fitView
              fitViewOptions={{ maxZoom: 1, padding: 0.12 }}
            >
              <Background />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          <aside aria-label="Selected package" className="overflow-y-auto border-line p-5 max-lg:border-t lg:border-l">
            {selected ? (
              <PackageDetails dependency={selected} index={index} projectName={report.project.name} getFindingUrl={(id) => getUrl("findings", id)} />
            ) : (
              <p className="text-sm text-muted">Select a package to see how it got into the project and what was found.</p>
            )}
          </aside>
        </div>
      )}
      <p className="text-sm text-muted">
        Solid outline: direct dependency. Dashed outline: brought in by another package. Bars show the most urgent finding.
        {graph.hiddenCount > 0 && <span role="status" className="font-medium text-ink"> {graph.hiddenCount} more packages are hidden. Search to find them.</span>}
      </p>
    </div>
  );
}
