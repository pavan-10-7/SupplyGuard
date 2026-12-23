import { useCallback, useSyncExternalStore } from "react";

const subscribe = (onChange) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

function decode(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
}

/** Routes look like #/report/<scan id>/<view>/<selected item>?level=HIGH. Anything else is the home page. */
export function parseRoute(hash) {
  const [path, query] = hash.replace(/^#\/?/, "").split("?");
  const [page, scanId, view = "overview", item = null] = path.split("/").map(decode);
  if (page !== "report" || !scanId) return { page: "home" };
  return { page, scanId, view, item, level: new URLSearchParams(query).get("level") };
}

export const reportUrl = (scanId, view = "overview", item) =>
  `#/${["report", scanId, view, ...(item ? [item] : [])].map(encodeURIComponent).join("/")}`;

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const navigate = useCallback((url) => {
    window.location.hash = url;
  }, []);
  return { route: parseRoute(hash), navigate };
}
