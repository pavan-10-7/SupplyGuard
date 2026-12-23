import { useState } from "react";
import { ScanDialog } from "./components/ScanDialog.jsx";
import { Sidebar } from "./components/Sidebar.jsx";
import { Button, Notice } from "./components/ui.jsx";
import { parseRoute, reportUrl, useRoute } from "./hooks/useRoute.js";
import { useScans } from "./hooks/useScans.js";
import { useTheme } from "./hooks/useTheme.js";
import { api } from "./lib/api.js";
import { getFolderName } from "./lib/format.js";
import { checkReport, parseReport } from "./lib/load-report.js";
import { Home } from "./views/Home.jsx";
import { ReportPage } from "./views/ReportPage.jsx";

// Reports that are open but not in history use this in place of a scan id.
const LOCAL_ID = "local";

const getOpenScanId = () => parseRoute(window.location.hash).scanId;

function HistoryNotice({ status, error, onRetry }) {
  if (status === "loading" || status === "ready") return null;
  const isOffline = status === "offline";
  return (
    <Notice tone={isOffline ? "warning" : "error"} title={isOffline ? "The SupplyGuard server is not running" : "History could not be loaded"}>
      <p>
        {isOffline ? "Start it with npm start to scan projects and see history. You can still open a report file." : error}
      </p>
      <Button className="mt-3" onClick={onRetry}>Try again</Button>
    </Notice>
  );
}

export function App() {
  const { route, navigate } = useRoute();
  const { theme, toggleTheme } = useTheme();
  const { status, scans, error, reload, addScan, removeScan } = useScans();
  const [localReport, setLocalReport] = useState(null);
  const [message, setMessage] = useState(null);
  const [isScanDialogOpen, setIsScanDialogOpen] = useState(false);
  const [scanningPath, setScanningPath] = useState(null);

  // A message belongs to the report it was shown on and disappears with it.
  const notify = (nextMessage) => setMessage({ tone: "error", ...nextMessage, scanId: getOpenScanId() });

  const showLocalReport = (report) => {
    setLocalReport(report);
    navigate(reportUrl(LOCAL_ID));
  };

  const openFile = async (file) => {
    try {
      showLocalReport(parseReport(await file.text()));
      setMessage(null);
    } catch (cause) {
      notify({ title: "The report could not be opened", text: cause.message });
    }
  };

  const openResult = ({ meta, report, saveError }) => {
    if (meta) return navigate(reportUrl(meta.id));
    showLocalReport(checkReport(report));
    return setMessage({ tone: "error", title: "Scan finished, but not saved", text: saveError, scanId: LOCAL_ID });
  };

  const scanProject = async (path) => {
    const startedOn = getOpenScanId();
    setScanningPath(path);
    try {
      const result = await api.startScan(path);
      if (result.meta) addScan(result.meta);
      setIsScanDialogOpen(false);
      if (getOpenScanId() === startedOn) return openResult(result);
      // Someone who opened another report in the meantime should not be pulled away from it.
      const open = () => openResult(result);
      return notify({ tone: "info", title: `Finished scanning ${getFolderName(path)}`, action: { label: "Open result", run: open } });
    } finally {
      setScanningPath(null);
    }
  };

  const rescanProject = async (path) => {
    try {
      await scanProject(path);
    } catch (cause) {
      notify({ title: `${getFolderName(path)} could not be scanned`, text: cause.message });
    }
  };

  const deleteScan = async (scan) => {
    await api.deleteScan(scan.id);
    const next = scans.find(({ id, projectPath }) => id !== scan.id && projectPath === scan.projectPath);
    if (scan.id === getOpenScanId()) navigate(next ? reportUrl(next.id, "history") : "#/");
    removeScan(scan.id);
  };

  const isLocal = route.scanId === LOCAL_ID;
  const showReport = route.page === "report" && (!isLocal || localReport);

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <Sidebar
        scans={scans}
        activeScanId={route.scanId}
        canScan={status === "ready" && scanningPath === null}
        theme={theme}
        onNewScan={() => setIsScanDialogOpen(true)}
        onOpenFile={openFile}
        onToggleTheme={toggleTheme}
      />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
          <HistoryNotice status={status} error={error} onRetry={reload} />
          {message && message.scanId === route.scanId && (
            <Notice tone={message.tone} title={message.title}>
              {message.text && <p>{message.text}</p>}
              {message.action && <Button className="mt-3" onClick={message.action.run}>{message.action.label}</Button>}
            </Notice>
          )}
          {showReport ? (
            <ReportPage
              route={route}
              navigate={navigate}
              scans={scans}
              localReport={isLocal ? localReport : null}
              scanningPath={scanningPath}
              onRescan={rescanProject}
              onDelete={deleteScan}
            />
          ) : (
            <Home status={status} scans={scans} onNewScan={() => setIsScanDialogOpen(true)} />
          )}
        </div>
      </main>
      {isScanDialogOpen && <ScanDialog onClose={() => setIsScanDialogOpen(false)} onScan={scanProject} />}
    </div>
  );
}
