import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { DependencyPath, UsageEvidence } from "../components/PackageDetails.jsx";
import { ScoreBreakdown } from "../components/ScoreBreakdown.jsx";
import { getEmptyTitle } from "../components/ScanNotices.jsx";
import { Card, EmptyMessage, LevelBadge, osvUrl, SafeLink, SearchBox, Select, SeverityLabel } from "../components/ui.jsx";
import { countByLevel, getLevel, LEVELS } from "../lib/levels.js";
import { matchesSearch } from "../lib/report-index.js";

const USAGE_OPTIONS = [["", "Any usage"], ["used", "Referenced in code"], ["unused", "No reference found"], ["not-detected", "Not referenced directly"], ["unknown", "Usage unknown"]];

function LevelFilter({ counts, value, onChange }) {
  return (
    <div role="group" aria-label="Level" className="flex flex-wrap gap-1.5">
      {LEVELS.map(({ id, label, fill }) => {
        const isActive = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(isActive ? "" : id)}
            className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${isActive ? "border-accent bg-accent-soft" : "border-line-strong bg-surface hover:bg-sunken"}`}
          >
            <span aria-hidden="true" className={`size-2 rounded-full ${fill}`} />
            {label}
            <span className="text-muted tabular-nums">{counts[id]}</span>
          </button>
        );
      })}
    </div>
  );
}

function FindingRow({ finding, isSelected, url }) {
  const ref = useRef(null);
  useEffect(() => {
    if (isSelected) ref.current.scrollIntoView?.({ block: "nearest" });
  }, [isSelected]);

  return (
    <li>
      <a
        ref={ref}
        href={url}
        aria-current={isSelected ? "true" : undefined}
        className={`relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 px-4 py-3 ${isSelected ? "bg-accent-soft" : "hover:bg-sunken"}`}
      >
        <span aria-hidden="true" className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${getLevel(finding.riskLevel).fill}`} />
        <span className="text-right text-lg leading-6 font-semibold tabular-nums">{finding.riskScore}</span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-medium wrap-anywhere">{finding.title}</span>
          <span className="block truncate text-sm text-muted">
            {finding.packageName}@{finding.installedVersion}<span className="sr-only">, {finding.riskLevel.toLowerCase()}</span>
          </span>
        </span>
      </a>
    </li>
  );
}

function DetailSection({ title, children }) {
  return (
    <section className="border-t border-line pt-5">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function FindingDetail({ finding, index, projectName, backUrl }) {
  const dependency = index.getDependency(finding.dependencyId);
  const vulnerability = index.getVulnerability(finding);
  const fixedVersions = vulnerability?.fixedVersions ?? [];

  return (
    <article className="space-y-6">
      <a href={backUrl} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent lg:hidden"><ArrowLeft size={16} aria-hidden="true" /> All findings</a>
      <header>
        <div className="flex flex-wrap items-center gap-3"><LevelBadge level={finding.riskLevel} /><SeverityLabel severity={finding.severity} /></div>
        <h2 className="mt-3 text-2xl leading-tight font-semibold tracking-tight wrap-anywhere">{finding.title}</h2>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="font-medium text-ink">{finding.packageName}@{finding.installedVersion}</span>
          <a href={osvUrl(finding.vulnerabilityId)} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
            {finding.vulnerabilityId} <ExternalLink size={13} aria-hidden="true" />
          </a>
          {vulnerability?.aliases.map((alias) => <span key={alias}>{alias}</span>)}
        </p>
      </header>
      <DetailSection title="Why it has this score"><ScoreBreakdown finding={finding} /></DetailSection>
      <div className="grid gap-6 md:grid-cols-2">
        <DetailSection title="How it got here"><DependencyPath dependency={dependency} index={index} projectName={projectName} /></DetailSection>
        <DetailSection title="Use in your code"><UsageEvidence usage={index.getUsage(finding.dependencyId)} /></DetailSection>
      </div>
      {fixedVersions.length > 0 && (
        <DetailSection title="Fixed in">
          <p className="flex flex-wrap gap-1.5">{fixedVersions.map((version) => <code key={version} className="rounded-md bg-sunken px-2 py-0.5 font-mono text-[13px]">{version}</code>)}</p>
          <p className="mt-2 text-sm text-muted">As listed in the advisory. Check for breaking changes before you update.</p>
        </DetailSection>
      )}
      {vulnerability?.details && (
        <DetailSection title="Advisory">
          <div className="max-h-96 max-w-prose overflow-y-auto text-sm whitespace-pre-line wrap-anywhere">{vulnerability.details}</div>
        </DetailSection>
      )}
      {vulnerability?.references.length > 0 && (
        <DetailSection title={`References (${vulnerability.references.length})`}>
          <ul className="space-y-1.5 text-sm">{vulnerability.references.map(({ url }, position) => <li key={position}><SafeLink url={url} /></li>)}</ul>
        </DetailSection>
      )}
    </article>
  );
}

export function Findings({ report, index, getUrl, item, initialLevel }) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState(initialLevel ?? "");
  const [usageStatus, setUsageStatus] = useState("");

  const visible = report.findings.filter(
    (finding) =>
      (level === "" || finding.riskLevel === level) &&
      (usageStatus === "" || index.getUsage(finding.dependencyId)?.status === usageStatus) &&
      matchesSearch(query, [finding.packageName, finding.vulnerabilityId, finding.title, ...(index.getVulnerability(finding)?.aliases ?? [])])
  );
  const chosen = report.findings.find(({ findingId }) => findingId === item);
  // Wide screens always show a detail pane, so fall back to the most urgent visible finding.
  const selected = chosen ?? visible[0];

  if (report.findings.length === 0) {
    return <Card><EmptyMessage title={getEmptyTitle(report, "No findings")}>There is nothing to put in order for this project.</EmptyMessage></Card>;
  }

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap gap-2 ${chosen ? "max-lg:hidden" : ""}`}>
        <SearchBox label="Search findings" value={query} onChange={setQuery} />
        <LevelFilter counts={countByLevel(report.findings)} value={level} onChange={setLevel} />
        <Select label="Usage" value={usageStatus} onChange={setUsageStatus} options={USAGE_OPTIONS} />
      </div>
      <div className="overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:h-[calc(100dvh-15rem)] lg:min-h-[32rem] lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className={`min-h-0 overflow-y-auto border-line lg:border-r ${chosen ? "max-lg:hidden" : ""}`}>
          <p role="status" className="border-b border-line px-4 py-2.5 text-[13px] text-muted">{visible.length} of {report.findings.length}, most urgent first</p>
          {visible.length === 0 ? (
            <EmptyMessage title="No findings match">Try a different search or filter.</EmptyMessage>
          ) : (
            <ul className="divide-y divide-line">
              {visible.map((finding) => (
                <FindingRow key={finding.findingId} finding={finding} isSelected={finding === selected} url={getUrl("findings", finding.findingId)} />
              ))}
            </ul>
          )}
        </div>
        <div key={selected?.findingId} className={`min-h-0 overflow-y-auto p-6 ${chosen ? "" : "max-lg:hidden"}`}>
          {selected && <FindingDetail finding={selected} index={index} projectName={report.project.name} backUrl={getUrl("findings")} />}
        </div>
      </div>
    </div>
  );
}
