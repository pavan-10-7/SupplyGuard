#!/usr/bin/env node
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { createScanStore } from "../src/store.js";

const HOST = "127.0.0.1";
const DEFAULT_PORT = 4600;

const port = Number(process.env.PORT ?? DEFAULT_PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error("PORT must be a number from 0 to 65535");
  process.exit(1);
}

const dataDirectory = process.env.SUPPLYGUARD_DATA_DIR ?? join(homedir(), ".supplyguard", "scans");
const dashboard = fileURLToPath(new URL("../../dashboard/dist", import.meta.url));
const app = createApp({
  store: createScanStore(dataDirectory),
  staticDirectory: existsSync(dashboard) ? dashboard : undefined,
});

const server = app.listen(port, HOST, (error) => {
  if (error) {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Set PORT to use another one.` : error.message);
    process.exit(1);
  }
  console.log(`SupplyGuard is running at http://localhost:${server.address().port}`);
  console.log(`Scan history: ${dataDirectory}`);
});
