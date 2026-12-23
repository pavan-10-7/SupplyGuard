import { ArrowRight, ShieldCheck } from "lucide-react";
import { LevelBar } from "../components/LevelBar.jsx";
import { ScoreChart } from "../components/ScoreChart.jsx";
import { ScoringGuide } from "../components/ScoringGuide.jsx";
import { Card, EmptyMessage } from "../components/ui.jsx";
import { formatDate, formatPackage, formatStatus, plural } from "../lib/format.js";
import { compareScans } from "../lib/history.js";
import { countByLevel, getLevel, LEVELS } from "../lib/levels.js";
import { rankPackages } from "../lib/report-index.js";

const TOP_PACKAGE_COUNT = 6;

function getHeadline(report, packages) {
  if (report.vulnerabilityScan.status === "failed") return "This project was not checked for vulnerabilities";
  if (packages.length === 0) {
    return report.vulnerabilityScan.status === "partial" ? "No vulnerabilities found so far" : "No known vulnerabilities";
  }
  const mostUrgent = packages.filter(({ topScore }) => topScore === packages[0].topScore);
  // Several versions of one package can be installed, but it should be named once.
  const [first, ...others] = new Set(mostUrgent.map(({ dependency }) => dependency.name));
  if (others.length === 0) return `Start with ${first}`;
  return `Start with ${first} and ${others.length === 1 ? others[0] : `${others.length} others`}`;
}

function getSubline(report, packages) {
  const { dependencyCount, findingCount } = report.summary;
  if (report.vulnerabilityScan.status === "failed") return `${plural(dependencyCount, "package")} found. Scan again when OSV can be reached.`;
  if (packages.length === 0) {
    const { scannedCount, queryCount } = report.vulnerabilityScan;
    return `OSV lists nothing for the ${scannedCount} of ${plural(queryCount, "published package version")} that were checked. New advisories are published daily.`;
  }
  return `${plural(findingCount, "finding")} in ${packages.length} of ${plural(dependencyCount, "installed package")}, ordered by severity and how this project uses each package.`;
}

function TopPackages({ packages, getUrl }) {
  return (
    <ol className="-mx-5 -mb-5 divide-y divide-line">
      {packages.slice(0, TOP_PACKAGE_COUNT).map(({ dependency, findings, topScore }) => (
        <li key={dependency.id}>
          <a href={getUrl("findings", findings[0].findingId)} className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 hover:bg-sunken">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className={`h-8 w-1 rounded-full ${getLevel(findings[0].riskLevel).fill}`} />
              <span className="text-lg font-semibold tabular-nums">{topScore}</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{formatPackage(dependency)}</span>
              <span className="block truncate text-sm text-muted">{findings[0].title}</span>
            </span>
            <span className="flex items-center gap-3 text-sm text-muted">
              <span className="w-24 max-sm:hidden"><LevelBar counts={countByLevel(findings)} /></span>
              <span className="w-20 text-right max-sm:w-auto">{plural(findings.length, "finding")}</span>
              <ArrowRight size={16} aria-hidden="true" className="group-hover:text-accent max-sm:hidden" />
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

function Coverage({ report }) {
  const { vulnerabilityScan, usageScan, dependencies } = report;
  const directCount = dependencies.filter(({ direct }) => direct).length;
  const usedCount = report.usage.filter(({ status }) => status === "used").length;
  const rows = [
    ["Installed packages", dependencies.length.toLocaleString(), `${directCount} direct`],
    ["Versions checked in OSV", `${vulnerabilityScan.scannedCount} of ${vulnerabilityScan.queryCount}`, formatStatus(vulnerabilityScan.status)],
    ["Source files analyzed", usageScan.filesAnalyzed.toLocaleString(), usageScan.filesSkipped > 0 ? `${usageScan.filesSkipped} skipped` : formatStatus(usageScan.status)],
    ["Packages referenced in code", usedCount.toLocaleString(), null],
  ];
  return (
    <dl className="space-y-3 text-sm">
      {rows.map(([label, value, note]) => (
        <div key={label} className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-semibold tabular-nums">{value}{note && <span className="block text-[13px] font-normal text-muted">{note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

function Changes({ current, previous }) {
  const changes = compareScans(current, previous);
  if (!changes) return <p className="text-sm text-muted">One of the last two scans was incomplete, so they can't be compared.</p>;
  return (
    <div className="text-sm">
      <p className="flex gap-6">
        <span><span className="block text-2xl font-semibold">{changes.added.length}</span>new</span>
        <span><span className="block text-2xl font-semibold">{changes.resolved.length}</span>resolved</span>
      </p>
      <p className="mt-2 text-muted">Compared with {formatDate(previous.scannedAt)}</p>
    </div>
  );
}

export function Overview({ report, index, getUrl, navigate, currentScan, previousScan }) {
  const packages = rankPackages(report, index);
  const counts = countByLevel(report.findings);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="max-w-3xl text-3xl leading-tight font-semibold tracking-tight text-balance wrap-anywhere sm:text-4xl">{getHeadline(report, packages)}</h2>
        <p className="mt-2 max-w-2xl text-muted">{getSubline(report, packages)}</p>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {packages.length > 0 ? (
            <>
              <Card title="Findings by priority score">
                <dl className="mb-2 flex flex-wrap gap-x-8 gap-y-2">
                  {LEVELS.map(({ id, label }) => (
                    <div key={id} className="flex flex-col-reverse">
                      <dt className="text-sm text-muted">{label}</dt>
                      <dd className="text-2xl font-semibold">{counts[id]}</dd>
                    </div>
                  ))}
                </dl>
                <ScoreChart findings={report.findings} onSelectLevel={(level) => navigate(`${getUrl("findings")}?level=${level}`)} />
              </Card>
              <Card
                title="Fix these packages first"
                action={<a href={getUrl("findings")} className="text-sm font-medium text-accent hover:underline">All findings</a>}
              >
                <TopPackages packages={packages} getUrl={getUrl} />
              </Card>
            </>
          ) : (
            <Card>
              {report.vulnerabilityScan.status === "success" ? (
                <div className="flex items-center gap-4 py-6">
                  <ShieldCheck size={40} aria-hidden="true" className="flex-none text-good" />
                  <p>Every published package version was checked, and OSV returned no advisories. This does not rule out unknown vulnerabilities.</p>
                </div>
              ) : (
                <EmptyMessage title="No results to show">The vulnerability lookup did not finish.</EmptyMessage>
              )}
            </Card>
          )}
        </div>
        <div className="space-y-5">
          <Card title="What was checked"><Coverage report={report} /></Card>
          {currentScan && previousScan && <Card title="Since the last scan"><Changes current={currentScan} previous={previousScan} /></Card>}
          <Card title="How scores work"><ScoringGuide reportVersion={report.riskFormulaVersion} /></Card>
        </div>
      </div>
    </div>
  );
}
