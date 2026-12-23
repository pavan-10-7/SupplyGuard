import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { parseLockfile } from "../src/parser/index.js";
import { createNpmProject, createProject, fixturePath } from "./helpers/project.js";

const byId = (dependencies, id) => dependencies.find((item) => item.id === id);
const hasCode = (code) => (error) => error.name === "ScanError" && error.code === code;

test("parses the basic-app fixture", async () => {
  const { project, dependencies } = await parseLockfile(fixturePath("basic-app"));

  assert.deepEqual(project, { name: "basic-app", version: "1.0.0", lockfileVersion: 3 });
  assert.equal(dependencies.length, 51);
  assert.deepEqual(
    dependencies.filter((item) => item.direct).map((item) => item.name),
    ["express", "lodash"]
  );
});

test("keeps dependsOn, dependedOnBy, depth and paths consistent", async () => {
  const { dependencies } = await parseLockfile(fixturePath("basic-app"));
  const ids = new Set(dependencies.map((item) => item.id));

  assert.equal(ids.size, dependencies.length);
  for (const item of dependencies) {
    for (const child of item.dependsOn) {
      assert.ok(byId(dependencies, child).dependedOnBy.includes(item.id));
    }
    for (const path of item.paths) {
      assert.equal(path.at(-1), item.id);
      assert.ok(byId(dependencies, path[0]).direct);
      assert.ok(path.every((id) => ids.has(id)));
    }
    assert.equal(item.depth, item.paths[0].length);
    assert.equal(item.direct, item.depth === 1);
  }
});

test("supports lockfile version 2", async (t) => {
  const root = await createNpmProject(
    t,
    { "": { dependencies: { a: "1" } }, "node_modules/a": { version: "1.0.0" } },
    {},
    2
  );

  const { project, dependencies } = await parseLockfile(root);

  assert.equal(project.lockfileVersion, 2);
  assert.equal(dependencies[0].name, "a");
});

test("keeps separate instances and resolves to the nearest one", async (t) => {
  const root = await createNpmProject(t, {
    "": { dependencies: { a: "1", b: "1", "@s/c": "1" } },
    "node_modules/a": { version: "1.0.0", dependencies: { dup: "1" } },
    "node_modules/a/node_modules/dup": { version: "1.0.0" },
    "node_modules/b": { version: "1.0.0", dependencies: { dup: "1" } },
    "node_modules/b/node_modules/dup": { version: "1.0.0" },
    "node_modules/@s/c": { version: "3.0.0", dependencies: { dup: "2" } },
    "node_modules/dup": { version: "2.0.0" },
  });

  const { dependencies } = await parseLockfile(root);

  assert.equal(dependencies.filter((item) => item.name === "dup").length, 3);
  assert.equal(byId(dependencies, "node_modules/@s/c").name, "@s/c");
  assert.deepEqual(byId(dependencies, "node_modules/a").dependsOn, ["node_modules/a/node_modules/dup"]);
  assert.deepEqual(byId(dependencies, "node_modules/@s/c").dependsOn, ["node_modules/dup"]);
});

test("uses the registry name for npm aliases", async (t) => {
  const root = await createNpmProject(t, {
    "": { dependencies: { alias: "npm:real@1" } },
    "node_modules/alias": { name: "real", version: "1.0.0" },
  });

  const { dependencies } = await parseLockfile(root);

  assert.equal(dependencies[0].name, "real");
  assert.equal(dependencies[0].direct, true);
});

test("marks dev, optional and unreachable packages", async (t) => {
  const root = await createNpmProject(t, {
    "": { devDependencies: { d: "1" }, optionalDependencies: { o: "1", absent: "1" } },
    "node_modules/d": { version: "1.0.0", dev: true },
    "node_modules/o": { version: "1.0.0", optional: true },
    "node_modules/orphan": { version: "1.0.0", extraneous: true },
  });

  const { dependencies } = await parseLockfile(root);
  const orphan = byId(dependencies, "node_modules/orphan");

  assert.equal(byId(dependencies, "node_modules/d").dev, true);
  assert.equal(byId(dependencies, "node_modules/o").optional, true);
  assert.deepEqual(
    [orphan.reachable, orphan.direct, orphan.depth, orphan.paths],
    [false, false, null, []]
  );
});

test("handles dependency cycles", async (t) => {
  const root = await createNpmProject(t, {
    "": { dependencies: { a: "1" } },
    "node_modules/a": { version: "1.0.0", dependencies: { b: "1" } },
    "node_modules/b": { version: "1.0.0", dependencies: { a: "1" } },
  });

  const { dependencies } = await parseLockfile(root);

  assert.deepEqual(byId(dependencies, "node_modules/b").paths, [["node_modules/a", "node_modules/b"]]);
});

test("treats workspace packages as part of the project", async (t) => {
  const root = await createNpmProject(t, {
    "": { workspaces: ["packages/*"] },
    "node_modules/ws": { resolved: "packages/ws", link: true },
    "packages/ws": { version: "1.0.0", dependencies: { a: "1" } },
    "packages/ws/node_modules/a": { version: "1.0.0" },
  });

  const { dependencies } = await parseLockfile(root);

  assert.deepEqual(dependencies.map((item) => [item.name, item.direct]), [["a", true]]);
});

test("limits stored paths but reports how many direct dependencies lead here", async (t) => {
  const names = Array.from({ length: 12 }, (_, index) => `p${String(index).padStart(2, "0")}`);
  const root = await createNpmProject(t, {
    "": { dependencies: Object.fromEntries(names.map((name) => [name, "1"])) },
    ...Object.fromEntries(
      names.map((name) => [`node_modules/${name}`, { version: "1.0.0", dependencies: { shared: "1" } }])
    ),
    "node_modules/shared": { version: "1.0.0" },
  });

  const { dependencies } = await parseLockfile(root);
  const shared = byId(dependencies, "node_modules/shared");

  assert.equal(shared.paths.length, 10);
  assert.equal(shared.pathCount, 12);
});

test("rejects a missing project and a file path", async (t) => {
  const root = await createProject(t, { "file.txt": "x" });

  await assert.rejects(parseLockfile(join(root, "nope")), hasCode("PROJECT_NOT_FOUND"));
  await assert.rejects(parseLockfile(join(root, "file.txt")), hasCode("PROJECT_NOT_DIRECTORY"));
});

test("rejects missing package.json and package-lock.json", async (t) => {
  const empty = await createProject(t, { "a.txt": "" });
  const noLock = await createProject(t, { "package.json": {} });

  await assert.rejects(parseLockfile(empty), hasCode("FILE_NOT_FOUND"));
  await assert.rejects(parseLockfile(noLock), (error) =>
    hasCode("FILE_NOT_FOUND")(error) && /package-lock\.json/.test(error.message)
  );
});

test("rejects invalid JSON and unusable lockfiles", async (t) => {
  const badJson = await createProject(t, { "package.json": {}, "package-lock.json": "{ nope" });
  const notObject = await createProject(t, { "package.json": {}, "package-lock.json": "null" });
  const v1 = await createProject(t, {
    "package.json": {},
    "package-lock.json": { lockfileVersion: 1, dependencies: {} },
  });
  const noPackages = await createProject(t, {
    "package.json": {},
    "package-lock.json": { lockfileVersion: 3 },
  });

  await assert.rejects(parseLockfile(badJson), hasCode("INVALID_JSON"));
  await assert.rejects(parseLockfile(notObject), hasCode("INVALID_JSON"));
  await assert.rejects(parseLockfile(v1), hasCode("UNSUPPORTED_LOCKFILE"));
  await assert.rejects(parseLockfile(noPackages), hasCode("UNSUPPORTED_LOCKFILE"));
});
