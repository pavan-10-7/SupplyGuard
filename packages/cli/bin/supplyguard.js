#!/usr/bin/env node
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { scan } from "@supplyguard/core";

const [cmd, target = ".", ...rest] = process.argv.slice(2);
if (cmd !== "scan") {
  console.error("Usage: supplyguard scan <project-path> [--out report.json]");
  process.exit(1);
}

const report = await scan(resolve(target));
const outIdx = rest.indexOf("--out");
if (outIdx !== -1) {
  await writeFile(rest[outIdx + 1], JSON.stringify(report, null, 2));
} else {
  console.log(JSON.stringify(report, null, 2));
}