import { useState } from "react";
import { DataTable, Panel, SearchBox, Select } from "../components/ui.jsx";
import { formatPackage, matchesSearch } from "../lib/report-index.js";

const FILTERS = {
  all: () => true,
  direct: ({ direct }) => direct,
  transitive: ({ direct }) => !direct,
};
const FILTER_OPTIONS = [["all", "All"], ["direct", "Direct"], ["transitive", "Transitive"]];

function formatPath(dependency, index) {
  if (!dependency.reachable) return "Not reachable from the project";
  if (dependency.paths.length === 0) return "Too long to show";
  return dependency.paths[0].map((id) => formatPackage(index.getDependency(id) ?? { name: id })).join(" → ");
}

function formatVulnerabilityCount(dependency, index) {
  const state = index.getCheckState(dependency);
  if (state === "checked") return index.getVulnerabilities(dependency.id).length;
  return state === "local" ? "Local package" : "Not checked";
}

export function Dependencies({ report, index }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const visible = report.dependencies
    .filter(FILTERS[filter])
    .filter(({ name, id }) => matchesSearch(query, [name, id]));

  return (
    <Panel title={`Dependencies (${visible.length} of ${report.dependencies.length})`}>
      <div className="mb-3 flex flex-wrap gap-4">
        <SearchBox label="Search" value={query} onChange={setQuery} />
        <Select label="Type" value={filter} onChange={setFilter} options={FILTER_OPTIONS} />
      </div>
      <p className="mb-2 text-xs text-slate-600">
        Usage comes from static analysis. "Unused" means no reference was found, not proof that the package is unused.
      </p>
      {visible.length === 0 ? (
        <p className="text-sm text-slate-600">No dependencies to show.</p>
      ) : (
        <DataTable headers={["Package", "Type", "Depth", "Shortest path", "Usage", "References", "Vulnerabilities"]}>
          {visible.map((dependency) => {
            const usage = index.getUsage(dependency.id);
            return (
              <tr key={dependency.id}>
                <td className="py-2 pr-4 font-medium">{formatPackage(dependency)}</td>
                <td className="py-2 pr-4">{dependency.direct ? "Direct" : "Transitive"}{dependency.dev && ", dev"}</td>
                <td className="py-2 pr-4 tabular-nums">{dependency.depth ?? "-"}</td>
                <td className="py-2 pr-4 text-slate-600">{formatPath(dependency, index)}</td>
                <td className="py-2 pr-4">{usage?.status ?? "unknown"}</td>
                <td className="py-2 pr-4 tabular-nums">{usage?.usageCount ?? 0}</td>
                <td className="py-2 tabular-nums">{formatVulnerabilityCount(dependency, index)}</td>
              </tr>
            );
          })}
        </DataTable>
      )}
    </Panel>
  );
}
