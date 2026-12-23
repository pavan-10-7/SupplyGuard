import { LEVELS } from "../lib/levels.js";
import { plural } from "../lib/format.js";

const BIN_SIZE = 5;
const BIN_COUNT = 100 / BIN_SIZE + 1;
const MAX_TOOLTIP_PACKAGES = 4;
const BANDS = [
  { id: "LOW", label: "Low", start: 0, end: 40 },
  { id: "MEDIUM", label: "Medium", start: 40, end: 65 },
  { id: "HIGH", label: "High", start: 65, end: 85 },
  { id: "CRITICAL", label: "Critical", start: 85, end: 105 },
];

function createBins(findings) {
  return Array.from({ length: BIN_COUNT }, (_, position) => {
    const score = position * BIN_SIZE;
    const items = findings.filter(({ riskScore }) => Math.floor(riskScore / BIN_SIZE) === position);
    return { score, items, band: BANDS.find(({ start, end }) => score >= start && score < end) };
  });
}

function Tooltip({ bin }) {
  const names = [...new Set(bin.items.map(({ packageName }) => packageName))];
  const side = bin.score > 50 ? "right-0" : "left-0";
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute bottom-full z-10 mb-6 hidden w-max max-w-56 rounded-lg bg-ink px-3 py-2 text-left text-[13px] text-canvas shadow-lg group-hover:block group-focus-visible:block ${side}`}
    >
      <span className="block font-semibold">Score {bin.score}: {plural(bin.items.length, "finding")}</span>
      {names.slice(0, MAX_TOOLTIP_PACKAGES).map((name) => <span key={name} className="block truncate">{name}</span>)}
      {names.length > MAX_TOOLTIP_PACKAGES && <span className="block">and {names.length - MAX_TOOLTIP_PACKAGES} more</span>}
    </span>
  );
}

/** Findings by score. Each column opens the findings at that level. */
export function ScoreChart({ findings, onSelectLevel }) {
  const bins = createBins(findings);
  const tallest = Math.max(1, ...bins.map(({ items }) => items.length));

  return (
    <figure>
      <div className="grid h-44 items-end gap-0.5 border-b border-line-strong pt-7" style={{ gridTemplateColumns: `repeat(${BIN_COUNT}, minmax(0, 1fr))` }}>
        {bins.map((bin) => {
          if (bin.items.length === 0) return <span key={bin.score} />;
          const { fill } = LEVELS.find(({ id }) => id === bin.band.id);
          return (
            <button
              key={bin.score}
              type="button"
              onClick={() => onSelectLevel(bin.band.id)}
              aria-label={`Score ${bin.score}: ${plural(bin.items.length, "finding")}. Show ${bin.band.label.toLowerCase()} findings`}
              className="group relative flex h-full items-end justify-center"
            >
              <span className="relative block w-full max-w-6" style={{ height: `${(bin.items.length / tallest) * 100}%` }}>
                <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-[13px] font-semibold tabular-nums">{bin.items.length}</span>
                <span className={`block h-full min-h-1 rounded-t transition-opacity group-hover:opacity-80 ${fill}`} />
                <Tooltip bin={bin} />
              </span>
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-0.5 text-[13px] text-muted">
        {BANDS.map(({ id, label, start, end }) => (
          <div key={id} style={{ flexGrow: end - start }} className="min-w-0 basis-0">
            <div className={`h-1 rounded-full ${LEVELS.find((level) => level.id === id).fill}`} />
            <div className="mt-1 truncate">{label} <span className="max-sm:hidden">{start}{"\u2013"}{Math.min(end - 1, 100)}</span></div>
          </div>
        ))}
      </div>
      <figcaption className="sr-only">Number of findings at each score from 0 to 100</figcaption>
    </figure>
  );
}
