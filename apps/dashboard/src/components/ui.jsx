import { ChevronDown, Search } from "lucide-react";
import { getLevel } from "../lib/levels.js";

const BUTTON_STYLES = {
  primary: "bg-accent text-on-accent hover:opacity-90",
  secondary: "border border-line-strong bg-surface hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
};

export function Button({ variant = "secondary", icon: Icon, className = "", children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ title, action, className = "", children }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 ${className}`}>
      {title && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Four bars, like a signal meter, so the level can be read without color. */
export function LevelMeter({ level }) {
  const { bars, fill } = getLevel(level);
  return (
    <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
      {[1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          style={{ height: `${25 * bar}%` }}
          className={`w-[3px] rounded-[1px] ${bar <= bars ? fill : "bg-line-strong opacity-60"}`}
        />
      ))}
    </span>
  );
}

/** SupplyGuard's contextual level. */
export function LevelBadge({ level }) {
  const { label, soft } = getLevel(level);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-semibold ${soft}`}>
      <LevelMeter level={level} />
      {label}
    </span>
  );
}

/** The advisory's own severity. Plain on purpose, so it is not mistaken for the contextual level. */
export function SeverityLabel({ severity }) {
  return <span className="text-[13px] text-muted">OSV severity: <span className="font-medium text-ink">{severity.toLowerCase()}</span></span>;
}

export function Tag({ children }) {
  return <span className="rounded-md border border-line px-1.5 py-0.5 text-[13px] text-muted">{children}</span>;
}

const NOTICE_STYLES = {
  info: { box: "bg-accent-soft", mark: "bg-accent" },
  warning: { box: "bg-medium-soft", mark: "bg-medium" },
  error: { box: "bg-critical-soft", mark: "bg-critical" },
};

export function Notice({ tone = "warning", title, children }) {
  const { box, mark } = NOTICE_STYLES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-xl p-4 text-sm ${box}`}>
      <span aria-hidden="true" className={`mt-1.5 size-2 flex-none rounded-full ${mark}`} />
      <div className="min-w-0 wrap-anywhere">
        <p className="font-semibold">{title}</p>
        {children}
      </div>
    </div>
  );
}

export function SearchBox({ label, value, onChange }) {
  return (
    <label className="relative block min-w-0 flex-1 basis-48">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-3 pl-9 text-sm placeholder:text-muted"
      />
    </label>
  );
}

export function Select({ label, value, onChange, options }) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 appearance-none rounded-lg border border-line-strong bg-surface pr-8 pl-3 text-sm font-medium"
      >
        {options.map(([optionValue, text]) => <option key={optionValue} value={optionValue}>{text}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2.5 text-muted" />
    </label>
  );
}

export function EmptyMessage({ title, children }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Links only to web addresses. Report files are untrusted, so other schemes are shown as text. */
export function SafeLink({ url }) {
  const isWebAddress = /^https?:\/\//i.test(url);
  if (!isWebAddress) return <span className="wrap-anywhere">{url}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="wrap-anywhere text-accent hover:underline">
      {url.replace(/^https?:\/\//i, "")}
    </a>
  );
}

export const osvUrl = (id) => `https://osv.dev/vulnerability/${encodeURIComponent(id)}`;
