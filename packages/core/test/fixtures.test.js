import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { scan, validateReport } from "../src/index.js";
import { createFakeOsv } from "./helpers/osv.js";
import { fixturePath } from "./helpers/project.js";

const { fixtures } = JSON.parse(
  await readFile(new URL("../../../evaluation/ground-truth.json", import.meta.url), "utf8")
);

for (const [name, truth] of Object.entries(fixtures)) {
  test(`${name}: detected references match the hand labels`, async () => {
    const report = await scan(fixturePath(name), { osv: createFakeOsv() });

    const references = report.usage.flatMap(({ packageName, evidence }) =>
      evidence.map(({ file, line, kind }) => `${file}:${line}:${packageName}:${kind}`)
    );
    assert.deepEqual(references.sort(), [...truth.references].sort());
    assert.deepEqual(validateReport(report), []);
  });
}

test("multi-version-app: usage maps to the installed copy the source resolves to", async () => {
  const { usage } = await scan(fixturePath("multi-version-app"), { osv: createFakeOsv() });

  const copies = usage.filter(({ packageName }) => packageName === "ms");
  assert.equal(copies.length, 4);
  assert.deepEqual(copies.filter(({ status }) => status === "used").map((item) => item.dependencyId), ["node_modules/ms"]);
});

test("malformed-lockfile: fails with a clear error", async () => {
  await assert.rejects(scan(fixturePath("malformed-lockfile"), { osv: createFakeOsv() }), {
    code: "INVALID_JSON",
  });
});
