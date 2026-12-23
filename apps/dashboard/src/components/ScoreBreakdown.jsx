import { getLevel } from "../lib/levels.js";
import { signed } from "../lib/format.js";

/** Turns a finding's rationale into bars that start where the previous one ended. */
export function createSteps({ baseScore, severity, rationale }) {
  const steps = [{ key: "base", label: `OSV severity: ${severity.toLowerCase()}`, delta: baseScore, from: 0, to: baseScore }];
  for (const { factor, delta, reason } of rationale) {
    const from = steps.at(-1).to;
    steps.push({ key: factor, label: reason, delta, from, to: from + delta });
  }
  return steps;
}

export function ScoreBreakdown({ finding }) {
  const steps = createSteps(finding);
  const scale = Math.max(100, ...steps.map(({ to }) => to));
  const toPercent = (value) => `${(value / scale) * 100}%`;
  const { fill } = getLevel(finding.riskLevel);

  const rows = [
    ...steps.map((step, index) => ({
      ...step,
      value: index === 0 ? String(step.delta) : signed(step.delta),
      color: index === 0 ? "bg-line-strong" : step.delta < 0 ? "bg-muted opacity-60" : "bg-accent",
    })),
    { key: "total", label: "Priority score", from: 0, to: finding.riskScore, value: String(finding.riskScore), color: fill, isTotal: true },
  ];

  return (
    <table className="w-full text-sm">
      <caption className="sr-only">How the priority score adds up</caption>
      <tbody>
        {rows.map(({ key, label, value, from, to, color, isTotal }) => (
          <tr key={key} className={isTotal ? "border-t border-line font-semibold" : ""}>
            <th scope="row" className={`py-2 pr-3 text-left ${isTotal ? "" : "font-normal"}`}>
              {label}
              <span aria-hidden="true" className="relative mt-1.5 block h-2 rounded-full bg-sunken">
                <span
                  className={`absolute h-full min-w-0.5 rounded-full ${color}`}
                  style={{ left: toPercent(Math.min(from, to)), width: toPercent(Math.abs(to - from)) }}
                />
              </span>
            </th>
            <td className="w-12 py-2 text-right align-top tabular-nums">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
