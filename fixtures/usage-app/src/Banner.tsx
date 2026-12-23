import type { ReactNode } from "react";
import escapeHtml from "escape-html";

export function Banner({ text }: { text: string }): ReactNode {
  return <strong>{escapeHtml(text)}</strong>;
}
