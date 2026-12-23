export const formatPackage = ({ name, version }) => (version ? `${name}@${version}` : name);

export const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count.toLocaleString()} ${count === 1 ? singular : pluralForm}`;

/** Finding counts that never make an unfinished lookup look complete. */
export function describeFindings({ vulnerabilityScanStatus: status, findingCount }) {
  if (status === "failed") return "Not checked";
  return status === "partial" ? `${plural(findingCount, "finding")}, incomplete` : plural(findingCount, "finding");
}

export function formatCount(count, status) {
  if (status === "failed") return "?";
  return status === "partial" ? `${count}+` : count.toLocaleString();
}

const STATUS_LABELS = {
  success: "Complete",
  partial: "Incomplete",
  failed: "Failed",
  "no-source": "No source files",
  used: "Used",
  unused: "Unused",
  "not-detected": "Not referenced",
  unknown: "Unknown",
};

export const formatStatus = (status) => STATUS_LABELS[status] ?? status;

export const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `\u2212${Math.abs(value)}` : "0");

export const formatDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export const getFolderName = (path) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
