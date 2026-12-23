import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scan, ScanError, validateReport } from "@supplyguard/core";
import { run } from "../src/main.js";

const fixture = fileURLToPath(new URL("../../../fixtures/basic-app", import.meta.url));

const respond = (body, status = 200) => new Response(JSON.stringify(body), { status });

async function fakeFetch(url, { body } = {}) {
  if (!body) return respond({ id: "GHSA-1", database_specific: { severity: "HIGH" } });
  return respond({
    results: JSON.parse(body).queries.map(({ package: { name } }) =>
      name === "lodash" ? { vulns: [{ id: "GHSA-1" }] } : {}
    ),
  });
}

async function runCli(argv, { fetch = fakeFetch, batchSize = 100 } = {}) {
  const output = { stdout: "", stderr: "" };
  const code = await run(argv, {
    scan: (path, options) => scan(path, { ...options, osv: { fetch, batchSize } }),
    stdout: (text) => { output.stdout += `${text}\n`; },
    stderr: (text) => { output.stderr += `${text}\n`; },
  });
  return { code, ...output };
}

async function createOutputPath(t) {
  const directory = await mkdtemp(join(tmpdir(), "supplyguard-cli-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return join(directory, "report.json");
}

test("prints a readable summary without absolute paths", async () => {
  const { code, stdout } = await runCli(["scan", fixture]);

  assert.equal(code, 0);
  assert.match(stdout, /basic-app 1\.0\.0/);
  assert.match(stdout, /51 \(2 direct\)/);
  assert.match(stdout, /85\s+CRITICAL\s+lodash@4\.17\.20\s+GHSA-1/);
  assert.ok(!stdout.includes(fixture));
});

test("prints a valid JSON report with --json", async () => {
  const { stdout } = await runCli(["scan", fixture, "--json"]);

  assert.deepEqual(validateReport(JSON.parse(stdout)), []);
});

test("writes the report with --out before or after the path", async (t) => {
  const out = await createOutputPath(t);

  const { code, stderr } = await runCli(["scan", "--out", out, fixture]);

  assert.equal(code, 0);
  assert.match(stderr, /Report written/);
  assert.deepEqual(validateReport(JSON.parse(await readFile(out, "utf8"))), []);
});

test("fails clearly when the report cannot be written", async (t) => {
  const out = join(await createOutputPath(t), "missing", "report.json");

  const { code, stderr } = await runCli(["scan", fixture, "--out", out]);

  assert.equal(code, 1);
  assert.match(stderr, /Could not write the report/);
});

test("fails clearly for an invalid project", async () => {
  const { code, stderr } = await runCli(["scan", join(fixture, "nope")]);

  assert.equal(code, 1);
  assert.match(stderr, /Scan failed: Project path does not exist/);
});

test("says vulnerabilities were not checked during an OSV outage", async () => {
  const { code, stdout } = await runCli(["scan", fixture], { fetch: async () => respond({}, 503) });

  assert.equal(code, 2);
  assert.match(stdout, /NOT CHECKED/);
  assert.match(stdout, /HTTP 503/);
});

test("warns about partial OSV coverage", async () => {
  let requests = 0;
  const fetch = async (url, init) => (++requests === 1 ? respond({}, 500) : fakeFetch(url, init));

  const { code, stdout } = await runCli(["scan", fixture], { fetch, batchSize: 30 });

  assert.equal(code, 0);
  assert.match(stdout, /partial OSV coverage, 21 of 51/);
});

for (const argv of [[], ["nope"], ["scan", "a", "b"], ["scan", "--out"], ["scan", "--wat"]]) {
  test(`shows usage for: ${JSON.stringify(argv)}`, async () => {
    const { code, stderr } = await runCli(argv);

    assert.equal(code, 1);
    assert.match(stderr, /Usage: supplyguard scan/);
  });
}

test("prints help", async () => {
  const { code, stdout } = await runCli(["--help"]);

  assert.equal(code, 0);
  assert.match(stdout, /Exit codes/);
});

test("removes terminal control characters from errors", async () => {
  const output = [];
  const code = await run(["scan", "x"], {
    scan: async () => { throw new ScanError("TEST", "bad \u001b[2J\u0007 name"); },
    stderr: (text) => output.push(text),
  });

  assert.equal(code, 1);
  assert.doesNotMatch(output.join(""), /[\u0000-\u001f]/);
});
