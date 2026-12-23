import { RISK_FORMULA } from "@supplyguard/core/risk";
import { signed } from "../lib/format.js";

function PointList({ title, rows }) {
  return (
    <section>
      <h4 className="mb-1.5 font-medium">{title}</h4>
      <dl className="space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ScoringGuide({ reportVersion }) {
  const { version, baseScores, deltas, bands, frequentReferenceThreshold } = RISK_FORMULA;
  if (reportVersion !== version) {
    return (
      <p className="text-sm text-muted">
        This report used scoring formula {reportVersion}. Each finding lists the points it received.
      </p>
    );
  }

  const rules = [
    ["Direct dependency", deltas.direct],
    ["Transitive dependency", deltas.transitive],
    ["Referenced in source code", deltas.used],
    [`More than ${frequentReferenceThreshold} references`, deltas.frequentReferences],
    ["Direct, with no reference found", deltas.unusedDirect],
  ];
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted">
        A score puts findings in order. It is a rule-based estimate, not a CVSS score or the chance of an attack.
      </p>
      <PointList
        title="Starting score, from OSV severity"
        rows={Object.entries(baseScores)
          .filter(([name]) => name !== "MODERATE")
          .map(([name, value]) => [name.charAt(0) + name.slice(1).toLowerCase(), value])}
      />
      <PointList title="Then adjusted for this project" rows={rules.map(([label, value]) => [label, signed(value)])} />
      <p className="text-muted">
        Limited to 0{"\u2013"}100. Levels start at {bands.filter(({ min }) => min > 0).map(({ min, level }) => `${min} (${level.toLowerCase()})`).join(", ")}. Formula {version}.
      </p>
    </div>
  );
}
