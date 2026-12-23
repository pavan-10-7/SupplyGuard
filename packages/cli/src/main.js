import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { scan as scanProject, ScanError } from "@supplyguard/core";
import { formatSummary } from "./summary.js";
import { clean } from "./text.js";

export const EXIT = { ok: 0, fatal: 1, vulnerabilitiesNotChecked: 2 };

const USAGE = `Usage: supplyguard scan [project-path] [options]

Options:
  --out <file>     Write the full JSON report to a file
  --json           Print the JSON report instead of a summary
  --include-path   Store the project's absolute path in the report
  --help           Show this help

Exit codes: 0 scan finished (may have partial coverage), 1 fatal error,
2 the OSV vulnerability lookup failed completely`;

function parseArguments(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: "string" },
      json: { type: "boolean" },
      "include-path": { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return { help: true };

  const [command, target = ".", ...extra] = positionals;
  if (command !== "scan") throw new Error(command ? `Unknown command: ${command}` : "No command given");
  if (extra.length > 0) throw new Error(`Unexpected argument: ${extra[0]}`);
  if (values.out === "") throw new Error("--out needs a file name");
  return { target, out: values.out, json: values.json, includeAbsolutePath: values["include-path"] };
}

/** Runs the CLI and resolves to its exit code. */
export async function run(argv, { scan = scanProject, stdout = console.log, stderr = console.error } = {}) {
  let args;
  try {
    args = parseArguments(argv);
  } catch (error) {
    stderr(`${clean(error.message)}\n\n${USAGE}`);
    return EXIT.fatal;
  }
  if (args.help) {
    stdout(USAGE);
    return EXIT.ok;
  }

  let report;
  try {
    report = await scan(args.target, { includeAbsolutePath: args.includeAbsolutePath });
  } catch (error) {
    if (!(error instanceof ScanError)) throw error;
    stderr(clean(`Scan failed: ${error.message}`));
    return EXIT.fatal;
  }

  const json = JSON.stringify(report, null, 2);
  stdout(args.json ? json : formatSummary(report));

  if (args.out) {
    try {
      await writeFile(args.out, `${json}\n`);
    } catch (error) {
      stderr(`Could not write the report to ${args.out} (${error.code ?? error.message})`);
      return EXIT.fatal;
    }
    stderr(`Report written to ${args.out}`);
  }

  return report.vulnerabilityScan.status === "failed" ? EXIT.vulnerabilitiesNotChecked : EXIT.ok;
}
