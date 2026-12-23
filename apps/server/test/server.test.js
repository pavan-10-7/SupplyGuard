import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scan, ScanError, validateReport } from "@supplyguard/core";
import { createApp } from "../src/app.js";
import { createScanStore } from "../src/store.js";

const fixture = fileURLToPath(new URL("../../../fixtures/usage-app", import.meta.url));

async function fakeFetch(url, { body } = {}) {
  if (!body) return Response.json({ id: "GHSA-1", database_specific: { severity: "HIGH" } });
  return Response.json({
    results: JSON.parse(body).queries.map(({ package: { name } }) => (name === "lodash" ? { vulns: [{ id: "GHSA-1" }] } : {})),
  });
}
const scanOffline = (path) => scan(path, { osv: { fetch: fakeFetch } });

async function startServer(t, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), "supplyguard-server-"));
  const store = options.store ?? createScanStore(join(directory, "scans"));
  const errors = [];
  const app = createApp({ scan: scanOffline, logError: (...details) => errors.push(details), ...options, store });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    await rm(directory, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (path, init = {}) => {
    const response = await fetch(`${base}${path}`, init);
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  const post = (body, headers = {}) =>
    request("/api/scans", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  return { request, post, errors, directory, port: server.address().port };
}

test("scans a project, saves it, and reads it back unchanged", async (t) => {
  const { request, post } = await startServer(t);

  const created = await post({ path: fixture });
  const { meta, report } = created.body.data;

  assert.equal(created.status, 201);
  assert.deepEqual(validateReport(report), []);
  assert.deepEqual((await request(`/api/scans/${meta.id}`)).body.data, report);
  const [listed] = (await request("/api/scans")).body.data;
  assert.equal(listed.projectPath, fixture);
  assert.equal(listed.levels.CRITICAL, 1);
  assert.deepEqual(listed.findingIds, ["GHSA-1:node_modules/lodash"]);
});

test("uses one history for different spellings of a folder", async (t) => {
  const { request, post } = await startServer(t);
  await post({ path: fixture });
  await post({ path: `${fixture}/../usage-app/` });

  const paths = (await request("/api/scans")).body.data.map(({ projectPath }) => projectPath);
  assert.equal(new Set(paths).size, 1);
});

test("lists newest first and deletes scans", async (t) => {
  const { request, post } = await startServer(t);
  const first = (await post({ path: fixture })).body.data.meta;
  const second = (await post({ path: fixture })).body.data.meta;

  assert.deepEqual((await request("/api/scans")).body.data.map(({ id }) => id), [second.id, first.id]);
  await request(`/api/scans/${first.id}`, { method: "DELETE" });

  assert.equal((await request("/api/scans")).body.data.length, 1);
  assert.equal((await request(`/api/scans/${first.id}`)).status, 404);
});

test("rejects invalid paths and projects with a clear message", async (t) => {
  const { post, directory } = await startServer(t);

  assert.equal((await post({})).status, 400);
  assert.equal((await post({ path: "relative" })).status, 400);
  assert.equal((await post("{")).status, 400);
  const missing = await post({ path: join(directory, "nope") });
  assert.equal(missing.status, 422);
  assert.match(missing.body.error, /does not exist/);
});

test("returns the report but says so when it cannot be saved", async (t) => {
  const store = { save: async () => { throw new Error("disk full"); } };
  const { post, errors } = await startServer(t, { store });

  const { body } = await post({ path: fixture });

  assert.equal(body.data.meta, null);
  assert.match(body.data.saveError, /could not be saved/);
  assert.equal(errors.length, 1);
});

test("skips damaged history entries and logs them", async (t) => {
  const { request, post, errors, directory } = await startServer(t);
  await post({ path: fixture });
  await writeFile(join(directory, "scans", "bad.meta.json"), "{");

  assert.equal((await request("/api/scans")).body.data.length, 1);
  assert.equal(errors.length, 1);
});

test("leaves no temporary files and ignores ids that are not scan ids", async (t) => {
  const { request, post, directory } = await startServer(t);
  await post({ path: fixture });

  assert.equal((await readdir(join(directory, "scans"))).length, 2);
  assert.equal((await request("/api/scans/..%2F..%2Fpackage")).status, 404);
});

test("hides internal errors", async (t) => {
  const { post, errors } = await startServer(t, { scan: async () => { throw new Error("secret detail"); } });

  const { status, body } = await post({ path: fixture });

  assert.equal(status, 500);
  assert.doesNotMatch(body.error, /secret/);
  assert.equal(errors.length, 1);
});

test("reports scan errors from the core", async (t) => {
  const { post } = await startServer(t, { scan: async () => { throw new ScanError("X", "No lockfile"); } });

  assert.equal((await post({ path: fixture })).body.error, "No lockfile");
});

test("lists folders and marks npm projects", async (t) => {
  const { request, directory } = await startServer(t);
  for (const name of ["app", "empty", ".hidden", "node_modules"]) await mkdir(join(directory, name));
  await writeFile(join(directory, "app", "package-lock.json"), "{}");
  const get = (path) => request(`/api/folders?path=${encodeURIComponent(path)}`);

  const { data } = (await get(directory)).body;

  assert.deepEqual(data.folders.map(({ name, isProject }) => [name, isProject]), [["app", true], ["empty", false]]);
  assert.equal((await get(join(directory, "app"))).body.data.isProject, true);
  assert.equal((await get(join(directory, "missing"))).status, 404);
  assert.equal((await get("relative")).status, 400);
  assert.equal((await get(join(directory, "app", "package-lock.json"))).status, 400);
});

test("refuses other websites and rebound host names", async (t) => {
  const { request, post, port } = await startServer(t);
  const getWithHost = (host) =>
    new Promise((resolve, reject) => {
      http.get({ host: "127.0.0.1", port, path: "/api/scans", headers: { host } }, (response) => {
        response.resume();
        resolve(response.statusCode);
      }).on("error", reject);
    });

  assert.equal((await post({ path: fixture }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await request("/api/scans", { headers: { "sec-fetch-site": "cross-site" } })).status, 403);
  assert.equal(await getWithHost("evil.example"), 403);
  assert.equal(await getWithHost(`localhost:${port}`), 200);
  assert.equal((await request("/api/scans", { headers: { "sec-fetch-site": "same-site" } })).status, 403);
  assert.equal((await post({ path: fixture }, { origin: "http://localhost:5173" })).status, 403);
  assert.equal((await post({ path: fixture }, { origin: `http://127.0.0.1:${port}` })).status, 201);
});

test("sets security headers", async (t) => {
  const { request } = await startServer(t);

  const { headers } = await request("/api/scans");

  assert.match(headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-powered-by"), null);
});
