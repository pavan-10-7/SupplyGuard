
import fs from "node:fs/promises";
import path from "node:path";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";

const traverse = traverseModule.default ?? traverseModule;

const SOURCE_EXTENSIONS = [
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
];

const IGNORED_DIRECTORIES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".next",
]);

async function collectSourceFiles(directory) {
  const files = [];

  async function walk(currentDirectory) {
    const entries = await fs.readdir(currentDirectory, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      const fullPath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          await walk(fullPath);
        }
      } else if (
        entry.isFile() &&
        SOURCE_EXTENSIONS.includes(path.extname(entry.name))
      ) {
        files.push(fullPath);
      }
    }
  }

  await walk(directory);
  return files;
}

function getPackageName(source) {
  if (!source || source.startsWith(".") || source.startsWith("/")) {
    return null;
  }

  if (source.startsWith("node:")) {
    return null;
  }

  const parts = source.split("/");

  return source.startsWith("@")
    ? parts.slice(0, 2).join("/")
    : parts[0];
}

function createDependencyMap(dependencies) {
  const map = new Map();

  for (const dependency of dependencies) {
    if (!dependency.name) continue;

    if (!map.has(dependency.name)) {
      map.set(dependency.name, []);
    }

    map.get(dependency.name).push(dependency);
  }

  return map;
}

function analyzeFile(filePath, projectPath, dependencyMap) {
  const source = require("fs").readFileSync(filePath, "utf8");

  let ast;

  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      errorRecovery: true,
      plugins: [
        "jsx",
        "typescript",
        "dynamicImport",
        "importMeta",
        "classProperties",
        "decorators-legacy",
      ],
    });
  } catch {
    return [];
  }

  const usages = [];

  function record(packageName, usageType) {
    if (!packageName || !dependencyMap.has(packageName)) return;

    for (const dependency of dependencyMap.get(packageName)) {
      usages.push({
        dependencyId: dependency.id,
        packageName,
        file: path.relative(projectPath, filePath),
        usageType,
      });
    }
  }

  traverse(ast, {
    ImportDeclaration(nodePath) {
      record(nodePath.node.source.value, "import");
    },

    ExportNamedDeclaration(nodePath) {
      if (nodePath.node.source) {
        record(nodePath.node.source.value, "re-export");
      }
    },

    ExportAllDeclaration(nodePath) {
      record(nodePath.node.source.value, "re-export");
    },

    CallExpression(nodePath) {
      const { callee, arguments: args } = nodePath.node;

      if (
        callee.type === "Identifier" &&
        callee.name === "require" &&
        args.length > 0 &&
        args[0].type === "StringLiteral"
      ) {
        record(args[0].value, "require");
      }

      if (
        callee.type === "Import" &&
        args.length > 0 &&
        args[0].type === "StringLiteral"
      ) {
        record(args[0].value, "dynamic-import");
      }
    },
  });

  return usages;
}

export async function analyzeUsage(projectPath, dependencies) {
  const absoluteProjectPath = path.resolve(projectPath);

  const dependencyMap = createDependencyMap(dependencies);

  const packageJsonPath = path.join(
    absoluteProjectPath,
    "package.json"
  );

  let packageJson = {};

  try {
    packageJson = JSON.parse(
      await fs.readFile(packageJsonPath, "utf8")
    );
  } catch {
    throw new Error("Unable to read project package.json");
  }

  const directDependencies = new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
    ...Object.keys(packageJson.optionalDependencies ?? {}),
    ...Object.keys(packageJson.peerDependencies ?? {}),
  ]);

  const files = await collectSourceFiles(absoluteProjectPath);

  const usages = [];

  for (const file of files) {
    usages.push(
      ...analyzeFile(file, absoluteProjectPath, dependencyMap)
    );
  }

  const usageByDependency = new Map();

  for (const usage of usages) {
    if (!usageByDependency.has(usage.dependencyId)) {
      usageByDependency.set(usage.dependencyId, []);
    }

    usageByDependency.get(usage.dependencyId).push(usage);
  }

  const results = dependencies.map((dependency) => {
    const dependencyUsages =
      usageByDependency.get(dependency.id) ?? [];

    return {
      dependencyId: dependency.id,
      name: dependency.name,
      version: dependency.version,
      isDirect: directDependencies.has(dependency.name),
      usageCount: dependencyUsages.length,
      files: [...new Set(
        dependencyUsages.map((usage) => usage.file)
      )],
      usageTypes: [...new Set(
        dependencyUsages.map((usage) => usage.usageType)
      )],
      status:
        dependencyUsages.length > 0
          ? "used"
          : directDependencies.has(dependency.name)
            ? "unused"
            : "not-detected",
    };
  });

  return results;
}
