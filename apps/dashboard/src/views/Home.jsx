import { ArrowRight, Plus } from "lucide-react";
import { Button } from "../components/ui.jsx";
import { LevelBar } from "../components/LevelBar.jsx";
import { reportUrl } from "../hooks/useRoute.js";
import { describeFindings, formatDate, getFolderName, plural } from "../lib/format.js";
import { groupByProject } from "../lib/history.js";

function Welcome({ onNewScan, canScan }) {
  const steps = [
    ["Reads your lockfile", "Every installed package, including the ones other packages bring in."],
    ["Checks OSV", "Known vulnerabilities for the exact versions you have."],
    ["Looks at your code", "Which of those packages your source files reference."],
    ["Puts findings in order", "A score from 0 to 100, with every point explained."],
  ];
  return (
    <div className="grid items-center gap-10 py-6 lg:min-h-[70vh] lg:grid-cols-2">
      <div>
        <h1 className="max-w-lg text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
          Know which vulnerable package to fix first
        </h1>
        <p className="mt-4 max-w-md text-lg text-muted">
          SupplyGuard scans an npm project on your computer and ranks its known vulnerabilities by how the project uses each package.
        </p>
        <Button variant="primary" icon={Plus} onClick={onNewScan} disabled={!canScan} className="mt-7 min-h-11 px-5 text-base">
          Scan a project
        </Button>
      </div>
      <ol className="rounded-2xl border border-line bg-surface">
        {steps.map(([title, text]) => (
          <li key={title} className="border-line p-5 not-last:border-b">
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ProjectRow({ project }) {
  const { latest, path, scans } = project;
  const { dependencyCount } = latest.summary;
  return (
    <li>
      <a href={reportUrl(latest.id)} className="group grid items-center gap-x-6 gap-y-3 p-5 hover:bg-sunken sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{latest.projectName ?? getFolderName(path)}</p>
          <p className="truncate font-mono text-[13px] text-muted" title={path}>{path}</p>
        </div>
        <div>
          <LevelBar counts={latest.levels} />
          <p className="mt-2 text-sm text-muted">
            {describeFindings(latest.summary)}, {plural(dependencyCount, "package")}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>{formatDate(latest.scannedAt)}<span className="block text-[13px]">{plural(scans.length, "scan")}</span></span>
          <ArrowRight size={18} aria-hidden="true" className="max-sm:hidden group-hover:text-accent" />
        </div>
      </a>
    </li>
  );
}

export function Home({ status, scans, onNewScan }) {
  if (status === "loading") return <p role="status" className="text-muted">Loading projects...</p>;

  const projects = groupByProject(scans);
  return (
    <div className="space-y-6">
      {projects.length === 0 ? (
        <Welcome onNewScan={onNewScan} canScan={status === "ready"} />
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {projects.map((project) => <ProjectRow key={project.path} project={project} />)}
          </ul>
        </>
      )}
    </div>
  );
}
