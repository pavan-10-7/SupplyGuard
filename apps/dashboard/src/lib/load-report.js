import { validateReport } from "@supplyguard/core/schema";

const DEFAULT_REPORT_URL = "/report.json";

/** Parses and checks report text. Throws an Error whose message can be shown to the user. */
export function parseReport(text) {
  let report;
  try {
    report = JSON.parse(text);
  } catch (cause) {
    throw new Error("This file is not valid JSON.", { cause });
  }

  const problems = validateReport(report);
  if (problems.length > 0) {
    throw new Error(`This is not a usable SupplyGuard report: ${problems.join("; ")}.`);
  }
  return report;
}

/** Loads public/report.json, or resolves to null when there isn't one. */
export async function fetchDefaultReport(fetchFn = fetch) {
  const response = await fetchFn(DEFAULT_REPORT_URL);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The report could not be loaded (HTTP ${response.status}).`);

  // Vite answers unknown paths with index.html.
  if (response.headers.get("content-type")?.includes("text/html")) return null;
  return parseReport(await response.text());
}
