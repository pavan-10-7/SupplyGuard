import { useState } from "react";
import { Drawer } from "../components/Drawer.jsx";
import { PackageDetails } from "../components/PackageDetails.jsx";
import { SortableTable } from "../components/SortableTable.jsx";
import { Card, EmptyMessage, SearchBox, Select } from "../components/ui.jsx";
import { LevelBar } from "../components/LevelBar.jsx";
import { formatPackage, formatStatus, plural } from "../lib/format.js";
import { countByLevel } from "../lib/levels.js";
import { matchesSearch } from "../lib/report-index.js";

const FILTERS = {
  all: () => true,
  direct: ({ direct }) => direct,
  transitive: ({ direct }) => !direct,
};
const TYPE_OPTIONS = [["all", "All types"], ["direct", "Direct"], ["transitive", "Transitive"]];
const UNREACHABLE_DEPTH = Number.MAX_SAFE_INTEGER;

function FindingsCell({ dependency, index }) {
  const state = index.getCheckState(dependency);
  if (state !== "checked") return <span className="text-muted">{state === "local" ? "Local package" : "Not checked"}</span>;
  const findings = index.getFindings(dependency.id);
  if (findings.length === 0) return <span className="text-muted">None</span>;
  return <span className="flex items-center gap-2 font-medium tabular-nums">{findings.length}<span className="w-16"><LevelBar counts={countByLevel(findings)} /></span></span>;
}

export function Dependencies({ report, index, getUrl, navigate, item }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const visible = report.dependencies.filter(FILTERS[type]).filter(({ name, id }) => matchesSearch(query, [name, id]));
  const selected = item ? index.getDependency(item) : null;
  const getUsage = ({ id }) => index.getUsage(id);

  const columns = [
    {
      id: "name",
      header: "Package",
      getValue: ({ name }) => name,
      render: (dependency) => (
        <a href={getUrl("dependencies", dependency.id)} onClick={(event) => event.stopPropagation()} className="font-medium wrap-anywhere hover:text-accent">
          {formatPackage(dependency)}
        </a>
      ),
    },
    { id: "type", header: "Type", getValue: ({ direct }) => (direct ? 0 : 1), render: ({ direct, dev }) => `${direct ? "Direct" : "Transitive"}${dev ? ", dev" : ""}` },
    { id: "depth", header: "Depth", align: "right", getValue: ({ depth }) => depth ?? UNREACHABLE_DEPTH, render: ({ depth }) => depth ?? "Unreachable" },
    { id: "usage", header: "Usage in code", getValue: (dependency) => getUsage(dependency)?.status ?? "unknown", render: (dependency) => formatStatus(getUsage(dependency)?.status ?? "unknown") },
    { id: "references", header: "References", align: "right", getValue: (dependency) => getUsage(dependency)?.usageCount ?? 0, render: (dependency) => getUsage(dependency)?.usageCount ?? 0 },
    { id: "findings", header: "Findings", getValue: ({ id }) => index.getFindings(id).length, render: (dependency) => <FindingsCell dependency={dependency} index={index} /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox label="Search packages" value={query} onChange={setQuery} />
        <Select label="Type" value={type} onChange={setType} options={TYPE_OPTIONS} />
        <p role="status" className="text-sm text-muted">{plural(visible.length, "package")}</p>
      </div>
      <Card className="!p-0">
        {visible.length === 0 ? (
          <EmptyMessage title="No packages match">Try a different search or filter.</EmptyMessage>
        ) : (
          <SortableTable caption="Dependencies" initialSort={{ id: "findings", isDescending: true }} columns={columns} rows={visible} getKey={({ id }) => id} selectedKey={selected?.id} onSelect={({ id }) => navigate(getUrl("dependencies", id))} />
        )}
      </Card>
      <p className="text-sm text-muted">Usage comes from static analysis. {"\u201c"}Unused{"\u201d"} means no reference was found, not proof that a package is unused.</p>
      {selected && (
        <Drawer key={selected.id} label={`Details for ${formatPackage(selected)}`} onClose={() => navigate(getUrl("dependencies"))}>
          <PackageDetails dependency={selected} index={index} projectName={report.project.name} getFindingUrl={(id) => getUrl("findings", id)} />
        </Drawer>
      )}
    </div>
  );
}
