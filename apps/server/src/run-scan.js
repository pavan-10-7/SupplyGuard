import { Worker } from "node:worker_threads";
import { ScanError } from "@supplyguard/core";

const WORKER_URL = new URL("./scan-worker.js", import.meta.url);
const DEFAULT_LIMITS = { timeoutMs: 5 * 60 * 1000, maxMemoryMb: 2048 };

/**
 * Scans in a separate thread with limited time and memory. Scanned projects are not
 * trusted, and one that is huge or crafted must not freeze or stop the server.
 */
export async function runScan(path, limits = {}) {
  const { timeoutMs, maxMemoryMb } = { ...DEFAULT_LIMITS, ...limits };
  const worker = new Worker(WORKER_URL, {
    workerData: { path },
    resourceLimits: { maxOldGenerationSizeMb: maxMemoryMb },
  });

  let timer;
  try {
    const { report, scanError } = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new ScanError("SCAN_TIMEOUT", "The scan took too long and was stopped")), timeoutMs);
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(new Error("The scan stopped without a result")));
    });
    if (scanError) throw new ScanError(scanError.code, scanError.message);
    return report;
  } catch (error) {
    if (error.code !== "ERR_WORKER_OUT_OF_MEMORY") throw error;
    throw new ScanError("SCAN_TOO_LARGE", "The project needs more memory than a scan may use", { cause: error });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
