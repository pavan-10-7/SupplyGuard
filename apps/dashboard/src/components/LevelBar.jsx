import { LEVELS } from "../lib/levels.js";

/** Thin segmented bar showing how findings split across levels. */
export function LevelBar({ counts, className = "" }) {
  const present = LEVELS.filter(({ id }) => counts[id] > 0);
  const text = present.map(({ id, label }) => `${counts[id]} ${label.toLowerCase()}`).join(", ") || "No findings";
  return (
    <span role="img" aria-label={text} title={text} className={`flex h-2 gap-0.5 overflow-hidden rounded-full ${className}`}>
      {present.length === 0 && <span className="flex-1 bg-line" />}
      {present.map(({ id, fill }) => <span key={id} style={{ flexGrow: counts[id] }} className={`min-w-1 basis-0 ${fill}`} />)}
    </span>
  );
}
