export const jsonResponse = (body, status = 200) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

export const dependency = (id, name = id, version = "1.0.0") => ({ id, name, version });

/**
 * Fake OSV server. `vulnsByPackage` maps "name@version" to advisory ids and
 * `advisories` maps ids to advisory bodies. Records every request in `calls`.
 */
export function createFakeOsv({ vulnsByPackage = {}, advisories = {}, onBatch, onAdvisory } = {}) {
  const calls = [];

  const fetch = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), body, signal: init.signal });

    if (String(url).endsWith("/querybatch")) {
      const batchIndex = calls.filter((call) => call.body).length - 1;
      const override = await onBatch?.(body, batchIndex, init);
      if (override) return override;
      return jsonResponse({
        results: body.queries.map(({ package: pkg, version }) => {
          const ids = vulnsByPackage[`${pkg.name}@${version}`];
          return ids ? { vulns: ids.map((id) => ({ id })) } : {};
        }),
      });
    }

    const id = decodeURIComponent(String(url).split("/").at(-1));
    return (await onAdvisory?.(id)) ?? jsonResponse(advisories[id] ?? { id });
  };

  return { fetch, calls, batches: () => calls.filter((call) => call.body) };
}
