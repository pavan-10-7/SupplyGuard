import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Card, Notice } from "../components/ui.jsx";
import { LevelBar } from "../components/LevelBar.jsx";
import { reportUrl } from "../hooks/useRoute.js";
import { describeFindings, formatCount, formatDate, plural } from "../lib/format.js";
import { compareScans } from "../lib/history.js";
import { LEVELS } from "../lib/levels.js";

const MAX_COLUMNS = 20;

/** Stacked columns, oldest to newest, of findings per scan. */
function TrendChart({ scans, activeScanId }) {
  const ordered = scans.slice(0, MAX_COLUMNS).toReversed();
  const tallest = Math.max(1, ...ordered.map(({ summary }) => summary.findingCount));
  return (
    <figure>
      <div className="flex h-40 items-end gap-3 border-b border-line-strong pt-6">
        {ordered.map((scan) => (
          <a
            key={scan.id}
            href={reportUrl(scan.id, "history")}
            title={formatDate(scan.scannedAt)}
            aria-label={`${formatDate(scan.scannedAt)}: ${describeFindings(scan.summary)}`}
            className={`group flex h-full w-6 flex-col items-center justify-end ${scan.id === activeScanId ? "" : "opacity-60 hover:opacity-100"}`}
          >
            <span className="mb-1 text-[13px] font-semibold tabular-nums">{formatCount(scan.summary.findingCount, scan.summary.vulnerabilityScanStatus)}</span>
            <span className="flex w-full flex-col gap-0.5 overflow-hidden rounded-t" style={{ height: `${(scan.summary.findingCount / tallest) * 82}%` }}>
              {LEVELS.filter(({ id }) => scan.levels[id] > 0).map(({ id, fill }) => <span key={id} style={{ flexGrow: scan.levels[id] }} className={`basis-0 ${fill}`} />)}
            </span>
          </a>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-4 text-[13px] text-muted">
        {LEVELS.map(({ id, label, fill }) => <span key={id} className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 rounded-full ${fill}`} />{label}</span>)}
        <span>Oldest to newest</span>
      </figcaption>
    </figure>
  );
}

function ChangeText({ scan, previous }) {
  if (!previous) return "First scan";
  const changes = compareScans(scan, previous);
  if (!changes) return "Can't be compared";
  if (changes.added.length + changes.resolved.length === 0) return "No change";
  return `${changes.added.length} new, ${changes.resolved.length} resolved`;
}

export function History({ projectScans, scanId, onDelete }) {
  const [error, setError] = useState(null);
  const handleDelete = async (scan) => {
    if (!window.confirm(`Delete the scan from ${formatDate(scan.scannedAt)}?`)) return;
    try {
      await onDelete(scan);
      setError(null);
    } catch (cause) {
      setError(cause.message);
    }
  };

  return (
    <div className="space-y-5">
      {error && <Notice tone="error" title="The scan could not be deleted"><p>{error}</p></Notice>}
      {projectScans.length > 1 && <Card title="Findings per scan"><TrendChart scans={projectScans} activeScanId={scanId} /></Card>}
      <Card title={plural(projectScans.length, "saved scan")}>
        <ul className="-mx-5 -mb-5 divide-y divide-line">
          {projectScans.map((scan, position) => (
            <li key={scan.id} className={`flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 text-sm ${scan.id === scanId ? "bg-accent-soft" : ""}`}>
              <a href={reportUrl(scan.id)} className="min-w-44 flex-1 font-medium hover:text-accent">
                {formatDate(scan.scannedAt)}{scan.id === scanId && <span className="font-normal text-muted"> (open)</span>}
              </a>
              <span className="w-28"><LevelBar counts={scan.levels} /></span>
              <span className="w-40">{describeFindings(scan.summary)}</span>
              <span className="w-36 text-muted"><ChangeText scan={scan} previous={projectScans[position + 1]} /></span>
              <Button variant="ghost" icon={Trash2} onClick={() => handleDelete(scan)} aria-label={`Delete scan from ${formatDate(scan.scannedAt)}`} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
