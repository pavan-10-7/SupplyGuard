import { Panel, RiskBadge } from "../components/ui.jsx";
import { ScoringGuide } from "../components/ScoringGuide.jsx";

const LEVELS = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

function Stat({ label, value, note }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
      {note && <dd className="text-xs text-slate-600">{note}</dd>}
    </div>
  );
}

export function Overview({ report }) {
  const { summary, vulnerabilityScan, usageScan, dependencies, findings } = report;
  const wasChecked = vulnerabilityScan.status !== "failed";
  const directCount = dependencies.filter(({ direct }) => direct).length;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Dependencies" value={summary.dependencyCount} note={`${directCount} direct`} />
        <Stat
          label="Vulnerabilities"
          value={wasChecked ? summary.vulnerabilityCount : "Not checked"}
          note={wasChecked ? `${vulnerabilityScan.uniqueVulnerabilityCount} unique advisories` : undefined}
        />
        <Stat label="Findings" value={wasChecked ? summary.findingCount : "Not checked"} />
        <Stat label="Vulnerability scan" value={vulnerabilityScan.status} />
        <Stat label="Usage analysis" value={usageScan.status} note={`${usageScan.filesAnalyzed} files analyzed`} />
      </dl>
      {wasChecked && (
        <Panel title="Findings by contextual level">
          <ul className="flex flex-wrap gap-4">
            {LEVELS.map((level) => (
              <li key={level} className="flex items-center gap-2">
                <RiskBadge level={level} />
                {findings.filter(({ riskLevel }) => riskLevel === level).length}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel><ScoringGuide reportVersion={report.riskFormulaVersion} /></Panel>
    </div>
  );
}
