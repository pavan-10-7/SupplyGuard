const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function getHostName(value) {
  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

/**
 * The API can read local folders, so only pages served from this computer may use it.
 * Checking Host stops DNS rebinding. Requiring the same origin stops other websites,
 * including other projects running on this computer.
 */
export function allowOnlyLocalPages(request, response, next) {
  const { host, origin, "sec-fetch-site": site } = request.headers;
  const isLocal =
    LOCAL_HOSTS.has(getHostName(`http://${host}`)) &&
    (origin === undefined || origin === `http://${host}`) &&
    (site === undefined || site === "same-origin" || site === "none");

  if (isLocal) return next();
  return response.status(403).json({ success: false, data: null, error: "Only local pages can use this API" });
}

export function setSecurityHeaders(_request, response, next) {
  response.set({
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  next();
}
