import { useState } from "react";
import { Panel, RiskBadge, SearchBox, Select, SeverityBadge } from "../components/ui.jsx";
import { EmptyResults } from "../components/ScanNotices.jsx";
import { ScoringGuide } from "../components/ScoringGuide.jsx";
import { matchesSearch } from "../lib/report-index.js";

const LEVEL_OPTIONS = [["", "All"], ["CRITICAL", "Critical"], ["HIGH", "High"], ["MEDIUM", "Medium"], ["LOW", "Low"]];
const signed = (value) => (value > 0 ? `+${value}` : String(value));

function Finding({ finding }) {
  return (
    <li className="py-3 wrap-anywhere">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-3">
          <span className="w-9 text-right text-lg font-semibold tabular-nums">{finding.riskScore}</span>
          <RiskBadge level={finding.riskLevel} />
          <span className="font-medium">{finding.packageName}@{finding.installedVersion}</span>
          <span className="min-w-48 flex-1 text-sm text-slate-700">{finding.title}</span>
          <span className="text-xs text-slate-600">
            Source severity <SeverityBadge severity={finding.severity} />
          </span>
        </summary>
        <div className="mt-2 text-sm sm:ml-12">
          <p className="text-slate-600">{finding.vulnerabilityId} in {finding.dependencyId}</p>
          <table className="mt-2">
            <tbody>
              <tr><td className="pr-4 text-right tabular-nums">{finding.baseScore}</td><td>Starting score for {finding.severity} severity</td></tr>
              {finding.rationale.map(({ factor, delta, reason }) => (
                <tr key={factor}><td className="pr-4 text-right tabular-nums">{signed(delta)}</td><td>{reason}</td></tr>
              ))}
              <tr className="border-t border-slate-300 font-semibold"><td className="pr-4 text-right tabular-nums">{finding.riskScore}</td><td>Score out of 100</td></tr>
            </tbody>
          </table>
        </div>
      </details>
    </li>
  );
}

export function Findings({ report }) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const visible = report.findings.filter(
    (finding) =>
      (level === "" || finding.riskLevel === level) &&
      matchesSearch(query, [finding.packageName, finding.vulnerabilityId, finding.title])
  );

  return (
    <Panel title={`Prioritized findings (${visible.length} of ${report.findings.length})`}>
      <ScoringGuide reportVersion={report.riskFormulaVersion} />
      <div className="my-3 flex flex-wrap gap-4">
        <SearchBox label="Search" value={query} onChange={setQuery} />
        <Select label="Level" value={level} onChange={setLevel} options={LEVEL_OPTIONS} />
      </div>
      {visible.length === 0 ? (
        <EmptyResults report={report}>No findings to show.</EmptyResults>
      ) : (
        <ul className="divide-y divide-slate-200">
          {visible.map((finding) => <Finding key={finding.findingId} finding={finding} />)}
        </ul>
      )}
    </Panel>
  );
}
