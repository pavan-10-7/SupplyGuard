import { objectsIn, textOrNull } from "../values.js";

const DATABASE_LABELS = new Set(["CRITICAL", "HIGH", "MODERATE", "MEDIUM", "LOW"]);

const CVSS_BANDS = [
  { min: 9, label: "CRITICAL" },
  { min: 7, label: "HIGH" },
  { min: 4, label: "MEDIUM" },
  { min: 0.1, label: "LOW" },
];

// Metric weights from the CVSS v3.1 specification, section 7.4.
const WEIGHTS = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  UI: { N: 0.85, R: 0.62 },
  C: { H: 0.56, L: 0.22, N: 0 },
  I: { H: 0.56, L: 0.22, N: 0 },
  A: { H: 0.56, L: 0.22, N: 0 },
};
const PRIVILEGE_WEIGHTS = {
  U: { N: 0.85, L: 0.62, H: 0.27 },
  C: { N: 0.85, L: 0.68, H: 0.5 },
};

/** The specification's Roundup: smallest one-decimal number not below `value`. */
function roundUp(value) {
  const scaled = Math.round(value * 100000);
  return scaled % 10000 === 0 ? scaled / 100000 : (Math.floor(scaled / 10000) + 1) / 10;
}

function calculateCvssV3(vector) {
  const metrics = Object.fromEntries(String(vector).split("/").map((part) => part.split(":")));
  const weight = (name) => WEIGHTS[name][metrics[name]];
  const isScopeChanged = metrics.S === "C";

  const impactBase = 1 - (1 - weight("C")) * (1 - weight("I")) * (1 - weight("A"));
  const impact = isScopeChanged
    ? 7.52 * (impactBase - 0.029) - 3.25 * (impactBase - 0.02) ** 15
    : 6.42 * impactBase;
  const exploitability =
    8.22 * weight("AV") * weight("AC") * weight("UI") * PRIVILEGE_WEIGHTS[metrics.S]?.[metrics.PR];

  const total = impact + exploitability;
  if (!Number.isFinite(total)) return null;
  if (impact <= 0) return 0;
  return roundUp(Math.min(isScopeChanged ? 1.08 * total : total, 10));
}

/**
 * Policy: use the advisory database's label, else derive one from a CVSS v3
 * vector, else UNKNOWN. A missing severity is never reported as low.
 */
export function normalizeSeverity(advisory) {
  const label = (textOrNull(advisory.database_specific?.severity) ?? "").toUpperCase();
  if (DATABASE_LABELS.has(label)) return { severity: label, severitySource: "database" };

  const vector = objectsIn(advisory.severity).find(({ type }) => type === "CVSS_V3")?.score;
  const score = vector ? calculateCvssV3(vector) : null;
  const band = score === null ? undefined : CVSS_BANDS.find(({ min }) => score >= min);

  return band
    ? { severity: band.label, severitySource: "cvss" }
    : { severity: "UNKNOWN", severitySource: "none" };
}
