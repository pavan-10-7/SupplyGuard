import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseLockfile } from "../src/parser/index.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const fixturePath = path.resolve(
  currentDir,
  "../../../fixtures/basic-app"
);

test("parses the basic-app lockfile", async () => {
  const result = await parseLockfile(fixturePath);

  assert.equal(result.project.name, "basic-app");
  assert.ok([2, 3].includes(result.project.lockfileVersion));

  assert.ok(Array.isArray(result.dependencies));
  assert.ok(result.dependencies.length > 0);
});

test("identifies direct dependencies", async () => {
  const result = await parseLockfile(fixturePath);

  const express = result.dependencies.find(
    (dependency) => dependency.name === "express"
  );

  const lodash = result.dependencies.find(
    (dependency) => dependency.name === "lodash"
  );

  assert.ok(express, "Express should exist");
  assert.ok(lodash, "Lodash should exist");

  assert.equal(express.direct, true);
  assert.equal(lodash.direct, true);

  assert.equal(express.depth, 1);
  assert.equal(lodash.depth, 1);
});

test("generates dependency relationships", async () => {
  const result = await parseLockfile(fixturePath);

  for (const dependency of result.dependencies) {
    assert.ok(Array.isArray(dependency.dependsOn));
    assert.ok(Array.isArray(dependency.dependedOnBy));
    assert.ok(Array.isArray(dependency.paths));
  }
});

test("generates unique dependency IDs", async () => {
  const result = await parseLockfile(fixturePath);

  const ids = result.dependencies.map((dependency) => dependency.id);

  assert.equal(ids.length, new Set(ids).size);
});

test("rejects a missing project", async () => {
  await assert.rejects(
    () => parseLockfile("./fixtures/non-existent"),
    /Unable to read/
  );
});
