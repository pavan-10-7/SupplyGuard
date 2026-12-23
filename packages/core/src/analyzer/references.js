import { extname } from "node:path";
import { isBuiltin } from "node:module";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";

// @babel/traverse is CommonJS, so Node exposes its function on `.default`.
const traverse = traverseModule.default ?? traverseModule;

const DECLARATION_PLUGINS = [["typescript", { dts: true }]];
const PLUGINS_BY_EXTENSION = {
  ".ts": ["typescript", "decorators-legacy"],
  ".tsx": ["typescript", "jsx", "decorators-legacy"],
};
const DEFAULT_PLUGINS = ["jsx", "decorators-legacy"];

/** "pkg/sub" -> "pkg", "@scope/pkg/sub" -> "@scope/pkg", anything not a package -> null. */
export function getPackageName(specifier) {
  if (/^[./#]/.test(specifier) || specifier.includes(":") || isBuiltin(specifier)) return null;

  const [first, second] = specifier.split("/");
  if (!first.startsWith("@")) return first || null;
  return second ? `${first}/${second}` : null;
}

function getPlugins(file) {
  if (file.endsWith(".d.ts")) return DECLARATION_PLUGINS;
  return PLUGINS_BY_EXTENSION[extname(file)] ?? DEFAULT_PLUGINS;
}

function getCallKind({ callee }) {
  if (callee.type === "Import") return "dynamic-import";
  return callee.type === "Identifier" && callee.name === "require" ? "require" : null;
}

/** Lists the static package references in one source file. Throws if it cannot be parsed. */
export function findPackageReferences(source, file) {
  const ast = parse(source, {
    sourceType: "unambiguous",
    allowReturnOutsideFunction: true,
    plugins: getPlugins(file),
  });
  const references = [];

  const addReference = (node, specifier, kind) => {
    if (specifier?.type !== "StringLiteral") return;
    const packageName = getPackageName(specifier.value);
    if (packageName) references.push({ packageName, line: node.loc.start.line, kind });
  };

  traverse(ast, {
    noScope: true,
    ImportDeclaration: ({ node }) => addReference(node, node.source, "import"),
    ExportNamedDeclaration: ({ node }) => addReference(node, node.source, "re-export"),
    ExportAllDeclaration: ({ node }) => addReference(node, node.source, "re-export"),
    TSExternalModuleReference: ({ node }) => addReference(node, node.expression, "require"),
    CallExpression: ({ node }) => {
      const kind = getCallKind(node);
      if (kind) addReference(node, node.arguments[0], kind);
    },
  });

  return references;
}
