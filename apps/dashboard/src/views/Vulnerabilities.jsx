import { useState } from "react";
import { getEmptyTitle } from "../components/ScanNotices.jsx";
import { SortableTable } from "../components/SortableTable.jsx";
import { Card, EmptyMessage, osvUrl, SearchBox, Select } from "../components/ui.jsx";
import { matchesSearch } from "../lib/report-index.js";

const SEVERITY_ORDER = ["UNKNOWN", "LOW", "MEDIUM", "MODERATE", "HIGH", "CRITICAL"];

export function Vulnerabilities({ report, getUrl, navigate }) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState("");
  const severities = SEVERITY_ORDER.toReversed().filter((name) => report.vulnerabilities.some((item) => item.severity === name));
  const visible = report.vulnerabilities.filter(
    (item) =>
      (severity === "" || item.severity === severity) &&
      matchesSearch(query, [item.packageName, item.id, item.summary, ...item.aliases])
  );
  const getKey = (item) => `${item.id}:${item.dependencyId}`;

  const columns = [
    {
      id: "advisory",
      header: "Advisory",
      getValue: ({ id }) => id,
      className: "whitespace-nowrap",
      render: ({ id, aliases }) => (
        <>
          <a href={osvUrl(id)} target="_blank" rel="noreferrer noopener" onClick={(event) => event.stopPropagation()} className="font-medium text-accent hover:underline">{id}</a>
          <span className="block text-[13px] text-muted">{aliases.join(", ")}</span>
        </>
      ),
    },
    { id: "package", header: "Package", getValue: ({ packageName }) => packageName, className: "font-medium", render: ({ packageName, version }) => `${packageName}@${version}` },
    { id: "summary", header: "Summary", className: "min-w-64", render: (item) => <a href={getUrl("findings", getKey(item))} className="hover:text-accent">{item.summary ?? "No summary available"}</a> },
    { id: "severity", header: "OSV severity", getValue: (item) => SEVERITY_ORDER.indexOf(item.severity), className: "capitalize", render: (item) => item.severity.toLowerCase() },
    { id: "fixed", header: "Fixed in", className: "font-mono text-[13px]", render: ({ fixedVersions = [] }) => fixedVersions.join(", ") || "Not listed" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <SearchBox label="Search vulnerabilities" value={query} onChange={setQuery} />
        <Select label="OSV severity" value={severity} onChange={setSeverity} options={[["", "Any severity"], ...severities.map((name) => [name, name.charAt(0) + name.slice(1).toLowerCase()])]} />
      </div>
      <Card className="!p-0">
        {visible.length === 0 ? (
          <EmptyMessage title={getEmptyTitle(report, "No known vulnerabilities to show")}>OSV lists only published advisories.</EmptyMessage>
        ) : (
          <SortableTable caption="Vulnerabilities" initialSort={{ id: "severity", isDescending: true }} columns={columns} rows={visible} getKey={getKey} onSelect={(item) => navigate(getUrl("findings", getKey(item)))} />
        )}
      </Card>
    </div>
  );
}
