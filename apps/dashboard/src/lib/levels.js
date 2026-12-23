/** Contextual levels, most urgent first, with the classes that color them. */
export const LEVELS = [
  { id: "CRITICAL", label: "Critical", bars: 4, fill: "bg-critical", soft: "bg-critical-soft" },
  { id: "HIGH", label: "High", bars: 3, fill: "bg-high", soft: "bg-high-soft" },
  { id: "MEDIUM", label: "Medium", bars: 2, fill: "bg-medium", soft: "bg-medium-soft" },
  { id: "LOW", label: "Low", bars: 1, fill: "bg-low", soft: "bg-low-soft" },
];

const UNKNOWN_LEVEL = { id: "UNKNOWN", label: "Unknown", bars: 0, fill: "bg-line-strong", soft: "bg-sunken" };

export const getLevel = (id) => LEVELS.find((level) => level.id === id) ?? { ...UNKNOWN_LEVEL, label: id || "Unknown" };

export const countByLevel = (findings) =>
  Object.fromEntries(LEVELS.map(({ id }) => [id, findings.filter(({ riskLevel }) => riskLevel === id).length]));
