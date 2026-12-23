import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

const compare = (a, b) =>
  typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));

/**
 * `columns`: { id, header, getValue, render, align, className }. Columns without
 * `getValue` cannot be sorted. Without `initialSort`, rows keep their given order until a header is used.
 */
export function SortableTable({ caption, columns, rows, getKey, onSelect, selectedKey, initialSort = null }) {
  const [sort, setSort] = useState(initialSort);
  const sortColumn = columns.find(({ id }) => id === sort?.id);
  const sorted = sortColumn
    ? [...rows].sort((a, b) => compare(sortColumn.getValue(a), sortColumn.getValue(b)) * (sort.isDescending ? -1 : 1))
    : rows;

  const toggleSort = (id) => setSort({ id, isDescending: sort?.id === id && !sort.isDescending });

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-[13px] text-muted">
            {columns.map(({ id, header, getValue, align }) => {
              const isSorted = sort?.id === id;
              const Arrow = isSorted && sort.isDescending ? ArrowDown : ArrowUp;
              return (
                <th
                  key={id}
                  scope="col"
                  aria-sort={isSorted ? (sort.isDescending ? "descending" : "ascending") : undefined}
                  className={`px-4 py-2.5 font-medium whitespace-nowrap ${align === "right" ? "text-right" : ""}`}
                >
                  {getValue ? (
                    <button type="button" onClick={() => toggleSort(id)} className="inline-flex items-center gap-1 hover:text-ink">
                      {header}
                      <Arrow size={13} aria-hidden="true" className={isSorted ? "" : "opacity-0"} />
                    </button>
                  ) : (
                    header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map((row) => (
            <tr
              key={getKey(row)}
              onClick={onSelect && (() => onSelect(row))}
              className={`align-top ${onSelect ? "cursor-pointer hover:bg-sunken" : ""} ${getKey(row) === selectedKey ? "bg-accent-soft" : ""}`}
            >
              {columns.map(({ id, render, align, className = "" }) => (
                <td key={id} className={`px-4 py-3 ${align === "right" ? "text-right tabular-nums" : ""} ${className}`}>
                  {render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
