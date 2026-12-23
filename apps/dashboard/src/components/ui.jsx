const LEVEL_STYLES = {
  CRITICAL: "bg-red-700 text-white",
  HIGH: "bg-orange-700 text-white",
  MEDIUM: "bg-amber-200 text-amber-950",
  MODERATE: "bg-amber-200 text-amber-950",
  LOW: "bg-sky-100 text-sky-900",
};
const NEUTRAL_STYLE = "bg-slate-200 text-slate-800";

/** Solid badge for SupplyGuard's contextual level. */
export function RiskBadge({ level }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${LEVEL_STYLES[level] ?? NEUTRAL_STYLE}`}>
      {level}
    </span>
  );
}

/** Outlined badge for the advisory's own severity, so it is not mistaken for the contextual level. */
export function SeverityBadge({ severity }) {
  return (
    <span className="rounded border border-slate-400 bg-white px-2 py-0.5 text-xs text-slate-700">
      {severity}
    </span>
  );
}

export function Panel({ title, children }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

const NOTICE_STYLES = {
  warning: "border-amber-400 bg-amber-50 text-amber-950",
  error: "border-red-400 bg-red-50 text-red-900",
};

export function Notice({ tone = "warning", title, children }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${NOTICE_STYLES[tone]}`}>
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function SearchBox({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded border border-slate-300 bg-white px-2 py-1"
      />
    </label>
  );
}

export function Select({ label, value, onChange, options }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded border border-slate-300 bg-white px-2 py-1"
      >
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>{text}</option>
        ))}
      </select>
    </label>
  );
}

export function DataTable({ headers, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-300 text-slate-600">
          <tr>{headers.map((header) => <th key={header} scope="col" className="py-2 pr-4 font-medium">{header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 align-top">{children}</tbody>
      </table>
    </div>
  );
}

/** Links only to web addresses. Report files are untrusted, so other schemes are shown as text. */
export function SafeLink({ url }) {
  const isWebAddress = /^https?:\/\//i.test(url ?? "");
  if (!isWebAddress) return <span className="break-all">{url}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="break-all text-blue-700 underline">
      {url}
    </a>
  );
}

export const osvUrl = (id) => `https://osv.dev/vulnerability/${encodeURIComponent(id)}`;
