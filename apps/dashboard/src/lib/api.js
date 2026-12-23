import { checkReport } from "./load-report.js";

/** The local SupplyGuard server did not answer. */
export class ServerUnavailableError extends Error {
  constructor(options) {
    super("The SupplyGuard server is not running.", options);
    this.name = "ServerUnavailableError";
  }
}

async function request(path, { body, ...init } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      ...(body ? { body: JSON.stringify(body), headers: { "content-type": "application/json" } } : {}),
    });
  } catch (cause) {
    throw new ServerUnavailableError({ cause });
  }

  // A missing server shows up as HTML from a static host or an empty error from the dev proxy.
  if (!response.headers.get("content-type")?.includes("application/json")) throw new ServerUnavailableError();

  const { success, data, error } = await response.json();
  if (!success) throw new Error(error);
  return data;
}

export const api = {
  listScans: () => request("/scans"),
  getReport: async (id) => checkReport(await request(`/scans/${encodeURIComponent(id)}`)),
  startScan: (path) => request("/scans", { method: "POST", body: { path } }),
  deleteScan: (id) => request(`/scans/${encodeURIComponent(id)}`, { method: "DELETE" }),
  listFolder: (path) => request(`/folders${path ? `?path=${encodeURIComponent(path)}` : ""}`),
};
