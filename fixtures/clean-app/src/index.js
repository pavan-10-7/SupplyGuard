import escapeHtml from "escape-html";
import once from "once";

export const render = once((text) => `<p>${escapeHtml(text)}</p>`);
