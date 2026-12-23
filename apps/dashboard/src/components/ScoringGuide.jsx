import { RISK_FORMULA } from "@supplyguard/core/risk";

const signed = (value) => (value > 0 ? `+${value}` : String(value));

export function ScoringGuide({ reportVersion }) {
  const { version, baseScores, deltas, bands, frequentReferenceThreshold } = RISK_FORMULA;
  if (reportVersion !== version) {
    return (
      <p className="text-sm text-slate-600">
        This report used scoring formula {reportVersion ?? "unknown"}. Each finding lists the points it received.
      </p>
    );
  }

  return (
    <details className="text-sm text-slate-700">
      <summary className="cursor-pointer font-medium">How scores work (formula {version})</summary>
      <div className="mt-2 space-y-1">
        <p>
          A score orders findings from 0 to 100. It is a heuristic, not a CVSS score or the probability of an attack.
        </p>
        <p>Starting score: {Object.entries(baseScores).map(([name, value]) => `${name} ${value}`).join(", ")}.</p>
        <p>
          Direct dependency {signed(deltas.direct)}, transitive {signed(deltas.transitive)}, static reference found{" "}
          {signed(deltas.used)}, more than {frequentReferenceThreshold} references {signed(deltas.frequentReferences)},
          direct with no reference found {signed(deltas.unusedDirect)}.
        </p>
        <p>Levels: {bands.map(({ min, level }) => `${level} from ${min}`).join(", ")}.</p>
      </div>
    </details>
  );
}
