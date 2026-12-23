const API_URL = "https://api.osv.dev/v1";
const ECOSYSTEM = "npm";
const MAX_PAGES = 20;

async function requestJson(path, init, { fetch, timeoutMs }) {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`OSV returned HTTP ${response.status}`);
    return await response.json();
  } catch (cause) {
    if (cause.name === "TimeoutError") {
      throw new Error(`OSV request timed out after ${timeoutMs} ms`, { cause });
    }
    // fetch() reports every connection problem as "fetch failed" and keeps the reason in `cause`.
    if (cause instanceof TypeError) {
      const reason = cause.cause?.code ?? cause.message;
      throw new Error(`OSV could not be reached (${reason})`, { cause });
    }
    if (cause instanceof SyntaxError) throw new Error("OSV returned invalid JSON", { cause });
    throw cause;
  }
}

const isValidResult = (result) =>
  result !== null &&
  typeof result === "object" &&
  (result.vulns === undefined ||
    (Array.isArray(result.vulns) && result.vulns.every((vuln) => typeof vuln?.id === "string")));

async function requestPage(queries, options) {
  const body = await requestJson(
    "/querybatch",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        queries: queries.map(({ name, version, pageToken }) => ({
          package: { name, ecosystem: ECOSYSTEM },
          version,
          ...(pageToken ? { page_token: pageToken } : {}),
        })),
      }),
    },
    options
  );

  const results = body?.results;
  if (!Array.isArray(results) || results.length !== queries.length || !results.every(isValidResult)) {
    throw new Error("OSV returned an unexpected response shape");
  }
  return results;
}

/** Resolves to a Map of query key to advisory ids, following pagination. */
export async function queryBatch(queries, options) {
  const idsByKey = new Map(queries.map(({ key }) => [key, []]));
  let pending = queries;

  for (let page = 0; pending.length > 0; page += 1) {
    if (page === MAX_PAGES) throw new Error(`OSV returned more than ${MAX_PAGES} pages`);

    const results = await requestPage(pending, options);
    results.forEach((result, index) => {
      const { key } = pending[index];
      const ids = (result.vulns ?? []).map((vuln) => vuln.id);
      idsByKey.set(key, [...new Set([...idsByKey.get(key), ...ids])]);
    });
    pending = pending.flatMap((query, index) =>
      results[index].next_page_token
        ? [{ ...query, pageToken: results[index].next_page_token }]
        : []
    );
  }
  return idsByKey;
}

export async function fetchAdvisory(id, options) {
  const advisory = await requestJson(`/vulns/${encodeURIComponent(id)}`, {}, options);
  if (advisory?.id !== id) throw new Error("OSV returned an unexpected response shape");
  return advisory;
}
