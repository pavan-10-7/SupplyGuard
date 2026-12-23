import is from "@sindresorhus/is";
import { codeFrameColumns } from "@babel/code-frame/lib/index.js";

export const show = (source) => (is.string(source) ? codeFrameColumns(source, { start: { line: 1 } }) : "");
