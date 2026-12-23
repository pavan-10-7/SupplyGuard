import { useRef } from "react";
import { FileUp, Moon, Plus, Sun } from "lucide-react";
import { formatCount, getFolderName } from "../lib/format.js";
import { groupByProject } from "../lib/history.js";
import { reportUrl } from "../hooks/useRoute.js";
import { Logo } from "./Logo.jsx";
import { LevelMeter } from "./ui.jsx";
import { LEVELS } from "../lib/levels.js";

const RAIL_BUTTON =
  "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-white/75 hover:bg-rail-raised hover:text-white";

function ProjectLink({ project, isActive }) {
  const { latest, path } = project;
  const topLevel = LEVELS.find(({ id }) => latest.levels[id] > 0);
  const isChecked = latest.summary.vulnerabilityScanStatus !== "failed";

  return (
    <a
      href={reportUrl(latest.id)}
      title={path}
      aria-current={isActive ? "page" : undefined}
      className={`flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-sm ${isActive ? "bg-rail-raised font-medium text-white" : "text-white/75 hover:bg-rail-raised hover:text-white"}`}
    >
      <LevelMeter level={isChecked ? topLevel?.id : undefined} />
      <span className="min-w-0 flex-1 truncate">{latest.projectName ?? getFolderName(path)}</span>
      <span className="text-[13px] text-white/60 tabular-nums">{formatCount(latest.summary.findingCount, latest.summary.vulnerabilityScanStatus)}</span>
    </a>
  );
}

function ReportFileButton({ onOpenFile }) {
  const inputRef = useRef(null);
  const handleChange = (event) => {
    const [file] = event.target.files;
    // Without this, choosing the same file again would not trigger a change event.
    event.target.value = "";
    if (file) onOpenFile(file);
  };
  return (
    <>
      <button type="button" className={RAIL_BUTTON} onClick={() => inputRef.current.click()}>
        <FileUp size={16} aria-hidden="true" /> Open report file
      </button>
      <input ref={inputRef} type="file" accept=".json,application/json" aria-label="Report file" onChange={handleChange} className="hidden" />
    </>
  );
}

export function Sidebar({ scans, activeScanId, canScan, theme, onNewScan, onOpenFile, onToggleTheme }) {
  const projects = groupByProject(scans);
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <aside className="rail flex flex-none flex-col gap-4 bg-rail p-4 lg:h-full lg:w-64">
      <div className="flex items-center justify-between gap-3">
        <a href="#/" aria-label="SupplyGuard home" className="rounded-lg"><Logo /></a>
        <button
          type="button"
          onClick={onNewScan}
          disabled={!canScan}
          className="flex min-h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold text-rail hover:bg-white/90 disabled:opacity-50 lg:hidden"
        >
          <Plus size={16} aria-hidden="true" /> New scan
        </button>
      </div>
      <button
        type="button"
        onClick={onNewScan}
        disabled={!canScan}
        className="hidden min-h-10 items-center justify-center gap-2 rounded-lg bg-white text-sm font-semibold text-rail hover:bg-white/90 disabled:opacity-50 lg:flex"
      >
        <Plus size={16} aria-hidden="true" /> New scan
      </button>
      {projects.length > 0 && (
        <nav aria-label="Projects" className="min-h-0 flex-1 overflow-y-auto max-lg:hidden">
          <h2 className="px-3 pb-1.5 text-[13px] text-white/60">Projects</h2>
          <ul className="space-y-0.5">
            {projects.map((project) => (
              <li key={project.path}>
                <ProjectLink project={project} isActive={project.scans.some(({ id }) => id === activeScanId)} />
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="flex gap-1 lg:mt-auto lg:flex-col">
        <ReportFileButton onOpenFile={onOpenFile} />
        <button type="button" className={RAIL_BUTTON} onClick={onToggleTheme}>
          <ThemeIcon size={16} aria-hidden="true" /> {theme === "dark" ? "Light theme" : "Dark theme"}
        </button>
      </div>
    </aside>
  );
}
