import { useState } from "react";
import { DataTable, Panel, SafeLink, SearchBox, Select, SeverityBadge, osvUrl } from "../components/ui.jsx";
import { matchesSearch } from "../lib/report-index.js";

function References({ references }) {
  if (references.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer text-slate-600">{references.length} references</summary>
      <ul className="space-y-1">
        {references.map(({ url }, index) => <li key={index}><SafeLink url={url} /></li>)}
      </ul>
    </details>
  );
}

export function Vulnerabilities({ report }) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState("");
  const { vulnerabilities, vulnerabilityScan } = report;
  const severities = [...new Set(vulnerabilities.map((item) => item.severity))];
  const visible = vulnerabilities.filter(
    (item) =>
      (severity === "" || item.severity === severity) &&
      matchesSearch(query, [item.packageName, item.id, item.summary, ...item.aliases])
  );
  const emptyMessage =
    vulnerabilityScan.status === "failed"
      ? "Vulnerabilities were not checked."
      : "No known vulnerabilities to show. OSV lists only published advisories.";

  return (
    <Panel title={`Vulnerabilities (${visible.length} of ${vulnerabilities.length})`}>
      <div className="mb-3 flex flex-wrap gap-4">
        <SearchBox label="Search" value={query} onChange={setQuery} />
        <Select
          label="Source severity"
          value={severity}
          onChange={setSeverity}
          options={[["", "All"], ...severities.map((name) => [name, name])]}
        />
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-slate-600">{emptyMessage}</p>
      ) : (
        <DataTable headers={["Package", "Advisory", "Source severity", "Summary"]}>
          {visible.map((item) => (
            <tr key={`${item.id}:${item.dependencyId}`}>
              <td className="py-2 pr-4 font-medium">{item.packageName}@{item.version}</td>
              <td className="py-2 pr-4">
                <a href={osvUrl(item.id)} target="_blank" rel="noreferrer noopener" className="text-blue-700 underline">{item.id}</a>
                <div className="text-xs text-slate-600">{item.aliases.join(", ")}</div>
              </td>
              <td className="py-2 pr-4"><SeverityBadge severity={item.severity} /></td>
              <td className="py-2">{item.summary ?? "No summary available"}<References references={item.references} /></td>
            </tr>
          ))}
        </DataTable>
      )}
    </Panel>
  );
}
