import { Notice } from "./ui.jsx";

const MAX_MESSAGES = 5;

function Messages({ items }) {
  return (
    <ul className="mt-1 list-disc pl-5">
      {items.slice(0, MAX_MESSAGES).map((item, index) => <li key={index}>{item}</li>)}
      {items.length > MAX_MESSAGES && <li>and {items.length - MAX_MESSAGES} more</li>}
    </ul>
  );
}

/** Explains an empty list without making an unfinished lookup look clean. */
export function EmptyResults({ report, children }) {
  const isUnchecked = report.vulnerabilityScan.status === "failed";
  return <p className="text-sm text-slate-600">{isUnchecked ? "Vulnerabilities were not checked." : children}</p>;
}

/** Warnings about incomplete coverage, shown above every view. */
export function ScanNotices({ report }) {
  const { vulnerabilityScan, usageScan } = report;
  const osvErrors = vulnerabilityScan.errors.map(({ vulnerabilityId, dependencyId, message }) =>
    [vulnerabilityId ?? dependencyId, message].filter(Boolean).join(": ")
  );
  const usageWarnings = usageScan.warnings.map(({ file, message }) => `${file}: ${message}`);

  return (
    <div className="space-y-2">
      {vulnerabilityScan.status === "failed" && (
        <Notice tone="error" title="Vulnerabilities were not checked">
          <p>The OSV lookup failed. This project may have known vulnerabilities that are not shown.</p>
          <Messages items={osvErrors} />
        </Notice>
      )}
      {vulnerabilityScan.status === "partial" && (
        <Notice title="Vulnerability results are incomplete">
          <p>{vulnerabilityScan.scannedCount} of {vulnerabilityScan.queryCount} package versions were checked.</p>
          <Messages items={osvErrors} />
        </Notice>
      )}
      {usageScan.status === "no-source" && (
        <Notice title="No source files found">
          <p>Package usage is unknown, so it did not affect any score.</p>
        </Notice>
      )}
      {["partial", "failed"].includes(usageScan.status) && (
        <Notice title="Some source files could not be analyzed">
          <p>Packages without a detected reference are marked unknown instead of unused.</p>
          <Messages items={usageWarnings} />
        </Notice>
      )}
    </div>
  );
}
