// Runs the real server for browser tests, with canned OSV answers and a temporary history folder.
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scan } from "@supplyguard/core";
import { createApp } from "../apps/server/src/app.js";
import { createScanStore } from "../apps/server/src/store.js";

const ADVISORIES = {
  "E2E-LODASH": { package: "lodash", severity: "HIGH", summary: "Example issue in lodash" },
  "E2E-MINIMIST": { package: "minimist", severity: "CRITICAL", summary: "Example issue in minimist" },
  "E2E-SEND": { package: "send", severity: "LOW", summary: "Example issue in send" },
};

async function fakeOsv(url, { body } = {}) {
  if (!body) {
    const id = String(url).split("/").at(-1);
    const { severity, summary } = ADVISORIES[id];
    return Response.json({ id, summary, database_specific: { severity }, references: [{ type: "WEB", url: "https://example.com" }] });
  }
  const results = JSON.parse(body).queries.map(({ package: { name } }) => {
    const vulns = Object.keys(ADVISORIES).filter((id) => ADVISORIES[id].package === name).map((id) => ({ id }));
    return vulns.length > 0 ? { vulns } : {};
  });
  return Response.json({ results });
}

const unreachableOsv = async () => {
  throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } });
};

const directory = await mkdtemp(join(tmpdir(), "supplyguard-e2e-"));
createApp({
  store: createScanStore(directory),
  scan: (path) => scan(path, { osv: { fetch: path.endsWith("clean-app") ? unreachableOsv : fakeOsv } }),
  staticDirectory: fileURLToPath(new URL("../apps/dashboard/dist", import.meta.url)),
}).listen(Number(process.env.PORT), "127.0.0.1");
