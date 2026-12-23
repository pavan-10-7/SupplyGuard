import { useEffect, useState } from "react";
import { api } from "../lib/api.js";

/** Loads a saved report. `localReport` is used instead when the report is not in history. */
export function useReport(scanId, localReport) {
  const [state, setState] = useState({ scanId: null, report: null, error: null });

  useEffect(() => {
    if (localReport) return undefined;
    let isCurrent = true;
    api.getReport(scanId).then(
      (report) => isCurrent && setState({ scanId, report, error: null }),
      (error) => isCurrent && setState({ scanId, report: null, error: error.message })
    );
    return () => {
      isCurrent = false;
    };
  }, [scanId, localReport]);

  if (localReport) return { report: localReport, error: null };
  return state.scanId === scanId ? state : { report: null, error: null };
}
