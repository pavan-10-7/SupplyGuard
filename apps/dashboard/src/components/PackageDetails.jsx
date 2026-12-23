import { ChevronRight, FileCode2 } from "lucide-react";
import { formatPackage, plural } from "../lib/format.js";
import { LevelBadge, Tag } from "./ui.jsx";

const USAGE_TEXT = {
  used: "Referenced in your source code",
  unused: "No reference found in your source code. This does not prove the package is unused.",
  "not-detected": "Not referenced directly. Other packages bring it in.",
  unknown: "Usage could not be determined",
};
const MAX_EVIDENCE = 8;

/** The route from the project to a package. */
export function DependencyPath({ dependency, index, projectName }) {
  if (!dependency.reachable) return <p className="text-sm text-muted">Nothing in this project leads to this package.</p>;
  if (dependency.paths.length === 0) return <p className="text-sm text-muted">The path is too long to show.</p>;

  const steps = [projectName ?? "Your project", ...dependency.paths[0].map((id) => formatPackage(index.getDependency(id)))];
  const others = dependency.pathCount - 1;
  return (
    <div className="text-sm">
      <ol className="flex flex-wrap items-center gap-1.5">
        {steps.map((step, position) => (
          <li key={position} className="flex min-w-0 items-center gap-1.5">
            {position > 0 && <ChevronRight size={14} aria-hidden="true" className="flex-none text-muted" />}
            <span className={`wrap-anywhere rounded-md px-2 py-0.5 ${position === steps.length - 1 ? "bg-accent-soft font-semibold" : "bg-sunken"}`}>{step}</span>
          </li>
        ))}
      </ol>
      {others > 0 && <p className="mt-2 text-muted">Also reached through {plural(others, "other direct dependency", "other direct dependencies")}.</p>}
    </div>
  );
}

export function UsageEvidence({ usage }) {
  const evidence = usage?.evidence ?? [];
  return (
    <div className="text-sm">
      <p>{USAGE_TEXT[usage?.status] ?? USAGE_TEXT.unknown}</p>
      {evidence.length > 0 && (
        <ul className="mt-2 space-y-1">
          {evidence.slice(0, MAX_EVIDENCE).map(({ file, line, kind }, position) => (
            <li key={position} className="flex items-baseline gap-2">
              <FileCode2 size={14} aria-hidden="true" className="flex-none translate-y-0.5 text-muted" />
              <code className="wrap-anywhere font-mono text-[13px]">{file}:{line}</code>
              <span className="text-muted">{kind}</span>
            </li>
          ))}
          {evidence.length > MAX_EVIDENCE && <li className="text-muted">and {evidence.length - MAX_EVIDENCE} more</li>}
        </ul>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function PackageDetails({ dependency, index, projectName, getFindingUrl }) {
  const findings = index.getFindings(dependency.id);
  const checkState = index.getCheckState(dependency);
  const emptyText = {
    checked: "No known vulnerabilities.",
    unchecked: "Not checked.",
    local: "Local package, not looked up in OSV.",
  }[checkState];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="wrap-anywhere text-lg font-semibold">{formatPackage(dependency)}</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Tag>{dependency.direct ? "Direct" : "Transitive"}</Tag>
          {dependency.dev && <Tag>Development</Tag>}
          {dependency.optional && <Tag>Optional</Tag>}
          {dependency.local && <Tag>Local</Tag>}
        </div>
        <code className="mt-2 block wrap-anywhere font-mono text-[13px] text-muted">{dependency.id}</code>
      </div>
      <Section title="How it got here"><DependencyPath dependency={dependency} index={index} projectName={projectName} /></Section>
      <Section title="Use in your code"><UsageEvidence usage={index.getUsage(dependency.id)} /></Section>
      <Section title={`Findings (${findings.length})`}>
        {findings.length === 0 ? (
          <p className="text-sm text-muted">{emptyText}</p>
        ) : (
          <ul className="divide-y divide-line">
            {findings.map((finding) => (
              <li key={finding.findingId}>
                <a href={getFindingUrl(finding.findingId)} className="flex gap-3 py-2.5 text-sm hover:text-accent">
                  <span className="w-7 flex-none text-right font-semibold tabular-nums">{finding.riskScore}</span>
                  <span className="min-w-0 flex-1 wrap-anywhere">{finding.title}</span>
                  <span className="flex-none"><LevelBadge level={finding.riskLevel} /></span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
