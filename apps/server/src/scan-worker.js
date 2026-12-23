import { parentPort, workerData } from "node:worker_threads";
import { scan, ScanError } from "@supplyguard/core";

try {
  parentPort.postMessage({ report: await scan(workerData.path) });
} catch (error) {
  if (!(error instanceof ScanError)) throw error;
  // Error classes do not survive the trip between threads, so their fields are sent.
  parentPort.postMessage({ scanError: { code: error.code, message: error.message } });
}
