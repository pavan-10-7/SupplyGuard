import { useMemo, useState } from "react";
import { Background, Controls, Handle, Position, ReactFlow } from "@xyflow/react";
import { Panel, RiskBadge, SearchBox, Select } from "../components/ui.jsx";
import { EmptyResults } from "../components/ScanNotices.jsx";
import { buildGraph } from "../lib/graph.js";
import { formatPackage } from "../lib/report-index.js";

const MODE_OPTIONS = [["vulnerable", "Vulnerable packages and their paths"], ["all", "All packages"]];

function PackageNode({ data, selected }) {
  const { dependency, vulnerabilityCount } = data;
  const color = vulnerabilityCount > 0 ? "border-red-600 bg-red-50" : "border-slate-400 bg-white";
  const line = dependency.direct ? "border-2" : "border border-dashed";

  return (
    <div className={`h-11 w-[190px] rounded px-2 py-1 text-xs ${color} ${line} ${selected ? "ring-2 ring-blue-500" : ""}`}>
      <Handle type="target" position={Position.Left} />
      <div className="truncate font-medium">{formatPackage(dependency)}</div>
      <div className="text-slate-700">
        {dependency.direct ? "direct" : "transitive"}
        {vulnerabilityCount > 0 && `, ${vulnerabilityCount} ${vulnerabilityCount === 1 ? "vulnerability" : "vulnerabilities"}`}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const NODE_TYPES = { package: PackageNode };

export function PackageDetails({ dependency, index }) {
  const usage = index.getUsage(dependency.id);
  const findings = index.getFindings(dependency.id);

  return (
    <div className="space-y-2 text-sm">
      <h3 className="font-semibold">{formatPackage(dependency)}</h3>
      <p className="break-all text-slate-600">{dependency.id}</p>
      <p>{dependency.direct ? "Direct" : "Transitive"} dependency, usage {usage?.status ?? "unknown"}</p>
      {usage?.evidence.length > 0 && (
        <ul className="list-disc pl-5">
          {usage.evidence.map(({ file, line, kind }, position) => <li key={position}>{file}:{line} ({kind})</li>)}
        </ul>
      )}
      <h4 className="font-medium">Findings ({findings.length})</h4>
      <ul className="space-y-2">
        {findings.map((finding) => (
          <li key={finding.findingId}>
            {finding.riskScore} <RiskBadge level={finding.riskLevel} /> {finding.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Graph({ report, index }) {
  const [mode, setMode] = useState("vulnerable");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const { nodes, edges, hiddenCount } = useMemo(
    () => buildGraph({ report, index, mode, query }),
    [report, index, mode, query]
  );
  const selected = selectedId ? index.getDependency(selectedId) : null;

  return (
    <Panel title="Dependency graph">
      <div className="mb-3 flex flex-wrap gap-4">
        <Select label="Show" value={mode} onChange={setMode} options={MODE_OPTIONS} />
        <SearchBox label="Search" value={query} onChange={setQuery} />
      </div>
      <p className="mb-2 text-xs text-slate-600">
        Red: has known vulnerabilities. Solid border: direct. Dashed border: transitive. Select a package for details.
      </p>
      {hiddenCount > 0 && (
        <p role="status" className="mb-2 text-sm text-amber-900">
          {hiddenCount} more packages are hidden to keep the graph readable. Search to narrow it down.
        </p>
      )}
      {nodes.length === 0 ? (
        mode === "vulnerable" ? (
          <EmptyResults report={report}>No vulnerable packages to show.</EmptyResults>
        ) : (
          <p className="text-sm text-slate-600">No packages to show.</p>
        )
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="h-[32rem] rounded border border-slate-200">
            <ReactFlow
              key={`${mode}:${query}`}
              nodes={nodes.map((node) => ({ ...node, selected: node.id === selectedId }))}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodeClick={(_event, node) => setSelectedId(node.id)}
              nodesDraggable={false}
              nodesConnectable={false}
              minZoom={0.1}
              fitView
            >
              <Background />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
          <aside className="max-h-[32rem] overflow-y-auto">
            {selected ? <PackageDetails dependency={selected} index={index} /> : <p className="text-sm text-slate-600">No package selected.</p>}
          </aside>
        </div>
      )}
    </Panel>
  );
}
