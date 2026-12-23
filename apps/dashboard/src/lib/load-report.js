import { validateReport } from "@supplyguard/core/schema";

/** Returns the report if it is safe to display. Throws an Error whose message can be shown to the user. */
export function checkReport(report) {
  const problems = validateReport(report);
  if (problems.length > 0) {
    throw new Error(`This is not a usable SupplyGuard report: ${problems.join("; ")}.`);
  }
  return report;
}

export function parseReport(text) {
  let report;
  try {
    report = JSON.parse(text);
  } catch (cause) {
    throw new Error("This file is not valid JSON.", { cause });
  }
  return checkReport(report);
}

export function downloadReport(report) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `supplyguard-${(report.project.name ?? "report").replace(/[^\w.-]+/g, "-")}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
