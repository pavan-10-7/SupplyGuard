import { useMemo } from "react";
import { Download, RefreshCw } from "lucide-react";
import { ErrorBoundary } from "../components/ErrorBoundary.jsx";
import { ScanNotices } from "../components/ScanNotices.jsx";
import { Button, Notice } from "../components/ui.jsx";
import { useReport } from "../hooks/useReport.js";
import { reportUrl } from "../hooks/useRoute.js";
import { formatCount, formatDate } from "../lib/format.js";
import { downloadReport } from "../lib/load-report.js";
import { createReportIndex } from "../lib/report-index.js";
import { Dependencies } from "./Dependencies.jsx";
import { Findings } from "./Findings.jsx";
import { Graph } from "./Graph.jsx";
import { History } from "./History.jsx";
import { Overview } from "./Overview.jsx";
import { Vulnerabilities } from "./Vulnerabilities.jsx";

const VIEWS = {
  overview: { label: "Overview", View: Overview },
  findings: { label: "Findings", View: Findings, getCount: ({ findings }) => findings.length },
  vulnerabilities: { label: "Vulnerabilities", View: Vulnerabilities, getCount: ({ vulnerabilities }) => vulnerabilities.length },
  dependencies: { label: "Dependencies", View: Dependencies, getCount: ({ dependencies }) => dependencies.length },
  graph: { label: "Graph", View: Graph },
  history: { label: "History", View: History },
};
const COUNTS_NEED_OSV = new Set(["findings", "vulnerabilities"]);

function Tabs({ report, view, getUrl, hasHistory }) {
  return (
    <nav aria-label="Report sections" className="flex gap-1 overflow-x-auto border-b border-line">
      {Object.entries(VIEWS)
        .filter(([id]) => id !== "history" || hasHistory)
        .map(([id, { label, getCount }]) => (
          <a
            key={id}
            href={getUrl(id)}
            aria-current={id === view ? "page" : undefined}
            className={`flex flex-none items-center gap-1.5 border-b-2 px-3 pt-2 pb-2.5 text-sm font-medium ${id === view ? "border-accent" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
            {getCount && <span className="text-[13px] font-normal text-muted tabular-nums">{formatCount(getCount(report), COUNTS_NEED_OSV.has(id) ? report.vulnerabilityScan.status : "success")}</span>}
          </a>
        ))}
    </nav>
  );
}

function LoadedReport({ report, route, navigate, currentScan, projectScans, isSaved, scanningPath, onRescan, onDelete }) {
  const index = useMemo(() => createReportIndex(report), [report]);
  const activeView = Object.hasOwn(VIEWS, route.view) ? route.view : "overview";
  const { View } = VIEWS[activeView];
  const getUrl = (nextView, item) => reportUrl(route.scanId, nextView, item);
  const { project } = report;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold wrap-anywhere">{project.name ?? "Unnamed project"} <span className="font-normal text-muted">{project.version}</span></h1>
          <p className="text-sm text-muted">
            Scanned <time dateTime={project.scannedAt}>{formatDate(project.scannedAt)}</time>
            {!isSaved && ", not in history"}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button icon={Download} onClick={() => downloadReport(report)}>Export JSON</Button>
          {currentScan && (
            <Button variant="primary" icon={RefreshCw} onClick={() => onRescan(currentScan.projectPath)} disabled={scanningPath !== null}>
              {scanningPath === currentScan.projectPath ? "Scanning..." : "Scan again"}
            </Button>
          )}
        </div>
      </header>
      <Tabs report={report} view={activeView} getUrl={getUrl} hasHistory={Boolean(currentScan)} />
      <ScanNotices report={report} />
      <ErrorBoundary key={activeView}>
        <View
          report={report}
          index={index}
          getUrl={getUrl}
          navigate={navigate}
          item={route.item}
          initialLevel={route.level}
          scanId={route.scanId}
          projectScans={projectScans}
          currentScan={currentScan}
          previousScan={projectScans[projectScans.indexOf(currentScan) + 1]}
          onDelete={onDelete}
        />
      </ErrorBoundary>
    </div>
  );
}

/** Shows one report. `localReport` is set for reports that are open but not in history. */
export function ReportPage({ route, scans, localReport, ...actions }) {
  const { report, error } = useReport(route.scanId, localReport);
  const currentScan = localReport ? undefined : scans.find(({ id }) => id === route.scanId);
  const projectScans = currentScan ? scans.filter(({ projectPath }) => projectPath === currentScan.projectPath) : [];

  if (error) return <Notice tone="error" title="This report could not be opened"><p>{error}</p></Notice>;
  if (!report) return <p role="status" className="text-muted">Loading report...</p>;
  return <LoadedReport report={report} route={route} currentScan={currentScan} projectScans={projectScans} isSaved={!localReport} {...actions} />;
}
