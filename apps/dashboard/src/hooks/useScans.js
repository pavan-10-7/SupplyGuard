import { useCallback, useEffect, useState } from "react";
import { api, ServerUnavailableError } from "../lib/api.js";

/** Scan history, newest first. `status` is "loading", "ready", "offline" (no server) or "error". */
export function useScans() {
  const [state, setState] = useState({ status: "loading", scans: [], error: null });

  const reload = useCallback(async () => {
    try {
      setState({ status: "ready", scans: await api.listScans(), error: null });
    } catch (error) {
      const status = error instanceof ServerUnavailableError ? "offline" : "error";
      setState((current) => ({ ...current, status, error: error.message }));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // The server confirms each change, so the list can be updated without loading it again.
  const addScan = (scan) => setState((current) => ({ ...current, scans: [scan, ...current.scans] }));
  const removeScan = (id) =>
    setState((current) => ({ ...current, scans: current.scans.filter((scan) => scan.id !== id) }));

  return { ...state, reload, addScan, removeScan };
}
