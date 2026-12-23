import { plural } from "../lib/format.js";
import { Notice } from "./ui.jsx";

const MAX_MESSAGES = 20;

function Messages({ label, items }) {
  if (items.length === 0) return null;
  return (
    <details className="mt-1">
      <summary className="w-fit font-medium underline underline-offset-2">{plural(items.length, label)}</summary>
      <ul className="mt-1 list-disc pl-4">
        {items.slice(0, MAX_MESSAGES).map((item, index) => <li key={index}>{item}</li>)}
        {items.length > MAX_MESSAGES && <li>and {items.length - MAX_MESSAGES} more in the exported report</li>}
      </ul>
    </details>
  );
}

/** Warnings about incomplete coverage, shown above every view. */
export function ScanNotices({ report }) {
  const { vulnerabilityScan, usageScan } = report;
  const osvErrors = vulnerabilityScan.errors.map(({ vulnerabilityId, dependencyId, message }) =>
    [vulnerabilityId ?? dependencyId, message].filter(Boolean).join(": ")
  );
  const usageWarnings = usageScan.warnings.map(({ file, message }) => `${file}: ${message}`);

  return (
    <>
      {vulnerabilityScan.status === "failed" && (
        <Notice tone="error" title="Vulnerabilities were not checked">
          <p>The OSV lookup failed, so this project may have known vulnerabilities that are not shown.</p>
          <Messages label="problem" items={osvErrors} />
        </Notice>
      )}
      {vulnerabilityScan.status === "partial" && (
        <Notice title="Vulnerability results are incomplete">
          <p>{vulnerabilityScan.scannedCount} of {vulnerabilityScan.queryCount} package versions were checked.</p>
          <Messages label="problem" items={osvErrors} />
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
          <Messages label="file" items={usageWarnings} />
        </Notice>
      )}
    </>
  );
}

/** Explains an empty list without making an unfinished lookup look clean. */
export function getEmptyTitle({ vulnerabilityScan: { status } }, title) {
  if (status === "failed") return "Vulnerabilities were not checked";
  return status === "partial" ? "Nothing found in the packages checked so far" : title;
}
