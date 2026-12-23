import fs from "node:fs";
import path from "path";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import { formatDuration } from "./time.cjs";

export { clsx } from "clsx";

dayjs.extend(utc);

export async function createId() {
  const { nanoid } = await import("nanoid");
  return nanoid();
}

export const readNow = (file) =>
  `${dayjs.utc().format()} ${formatDuration(1000)} ${fs.readFileSync(path.resolve(file), "utf8")}`;
