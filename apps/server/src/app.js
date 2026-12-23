import { realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute } from "node:path";
import express from "express";
import { ScanError } from "@supplyguard/core";
import { listFolder } from "./folders.js";
import { allowOnlyLocalPages, setSecurityHeaders } from "./guard.js";
import { runScan } from "./run-scan.js";

const FOLDER_ERRORS = {
  ENOENT: [404, "Folder not found"],
  ENOTDIR: [400, "This path is not a folder"],
  EACCES: [403, "This folder cannot be read"],
  EPERM: [403, "This folder cannot be read"],
};

const succeed = (response, data, status = 200) =>
  response.status(status).json({ success: true, data, error: null });
const fail = (response, status, error) => response.status(status).json({ success: false, data: null, error });

function createApi({ store, scan, logError }) {
  const api = express.Router();
  api.use(allowOnlyLocalPages, express.json({ limit: "10kb" }));

  api.get("/scans", async (_request, response) => {
    succeed(response, await store.list((name, error) => logError(`Skipped unreadable history entry ${name}`, error)));
  });

  api.post("/scans", async (request, response) => {
    const givenPath = request.body?.path;
    if (typeof givenPath !== "string" || !isAbsolute(givenPath)) {
      return fail(response, 400, "Enter the full path to a project folder");
    }
    // Different spellings of a folder must share one history. The scan explains paths that don't exist.
    const path = await realpath(givenPath).catch(() => givenPath);

    let report;
    try {
      report = await scan(path);
    } catch (error) {
      if (error instanceof ScanError) return fail(response, 422, error.message);
      throw error;
    }

    try {
      return succeed(response, { meta: await store.save(path, report), report, saveError: null }, 201);
    } catch (error) {
      // The scan itself is still useful, but it must not look saved.
      logError("Could not save the scan", error);
      return succeed(response, { meta: null, report, saveError: "This scan could not be saved to history" });
    }
  });

  api.get("/scans/:id", async (request, response) => {
    const report = await store.get(request.params.id);
    return report ? succeed(response, report) : fail(response, 404, "This scan no longer exists");
  });

  api.delete("/scans/:id", async (request, response) => {
    await store.remove(request.params.id);
    succeed(response, null);
  });

  api.get("/folders", async (request, response) => {
    const path = request.query.path ?? homedir();
    if (typeof path !== "string" || !isAbsolute(path)) return fail(response, 400, "Enter a full folder path");
    try {
      return succeed(response, await listFolder(path));
    } catch (error) {
      const known = FOLDER_ERRORS[error.code];
      if (known) return fail(response, ...known);
      throw error;
    }
  });

  api.use((_request, response) => fail(response, 404, "Not found"));
  return api;
}

/** Builds the HTTP app. `staticDirectory` holds the built dashboard, if there is one. */
export function createApp({ store, scan = runScan, staticDirectory, logError = console.error }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(setSecurityHeaders);
  app.use("/api", createApi({ store, scan, logError }));
  if (staticDirectory) app.use(express.static(staticDirectory));

  // Express recognizes error handlers by their four parameters.
  app.use((error, _request, response, _next) => {
    if (error.status >= 400 && error.status < 500) return fail(response, error.status, "Invalid request");
    logError("Request failed", error);
    return fail(response, 500, "Something went wrong. See the server log for details");
  });
  return app;
}
