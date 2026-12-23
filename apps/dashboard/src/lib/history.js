/** Groups scans by project folder. Scans arrive newest first, so each group's first scan is its latest. */
export function groupByProject(scans) {
  const projects = new Map();
  for (const scan of scans) {
    projects.set(scan.projectPath, [...(projects.get(scan.projectPath) ?? []), scan]);
  }
  return [...projects].map(([path, projectScans]) => ({ path, scans: projectScans, latest: projectScans[0] }));
}

const wasChecked = ({ summary }) => summary.vulnerabilityScanStatus === "success";

/** Findings that appeared or went away, or null when either scan was incomplete and can't be compared. */
export function compareScans(current, previous) {
  if (!previous || !wasChecked(current) || !wasChecked(previous)) return null;
  const before = new Set(previous.findingIds);
  const after = new Set(current.findingIds);
  return {
    added: current.findingIds.filter((id) => !before.has(id)),
    resolved: previous.findingIds.filter((id) => !after.has(id)),
  };
}
