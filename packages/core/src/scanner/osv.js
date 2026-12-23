import { fetchAdvisory, queryBatch } from "./client.js";
import { normalizeSeverity } from "./severity.js";

const DEFAULT_OPTIONS = { batchSize: 100, timeoutMs: 15_000, concurrency: 8 };

const asArray = (value) => (Array.isArray(value) ? value : []);
const getKey = ({ name, version }) => `${name}@${version}`;

function resolveOptions(options) {
  const resolved = { fetch: globalThis.fetch, ...DEFAULT_OPTIONS, ...options };
  for (const name of Object.keys(DEFAULT_OPTIONS)) {
    if (!Number.isInteger(resolved[name]) || resolved[name] < 1) {
      throw new RangeError(`${name} must be a positive integer`);
    }
  }
  return resolved;
}

function chunk(items, size) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );
}

async function queryAll(queries, options) {
  const idsByKey = new Map();
  const errors = [];

  for (const [batch, batchQueries] of chunk(queries, options.batchSize).entries()) {
    try {
      const result = await queryBatch(batchQueries, options);
      for (const [key, ids] of result) idsByKey.set(key, ids);
    } catch (error) {
      errors.push({
        stage: "query",
        batch,
        message: error.message,
        packages: batchQueries.map(({ key }) => key),
      });
    }
  }
  return { idsByKey, errors };
}

/** The batch endpoint returns only ids, so summaries and severity need a request per advisory. */
async function fetchAdvisories(ids, options) {
  const advisories = new Map();
  const errors = [];

  for (const group of chunk(ids, options.concurrency)) {
    const settled = await Promise.allSettled(group.map((id) => fetchAdvisory(id, options)));
    settled.forEach((result, index) => {
      const id = group[index];
      if (result.status === "fulfilled") advisories.set(id, result.value);
      else errors.push({ stage: "advisory", vulnerabilityId: id, message: result.reason.message });
    });
  }
  return { advisories, errors };
}

function normalizeAdvisory(advisory, packageName) {
  const affected = asArray(advisory.affected).filter(
    ({ package: pkg }) => pkg?.ecosystem === "npm" && pkg.name === packageName
  );
  const fixedVersions = affected
    .flatMap(({ ranges }) => asArray(ranges))
    .flatMap(({ events }) => asArray(events))
    .flatMap(({ fixed }) => (fixed ? [fixed] : []));

  return {
    id: advisory.id,
    summary: advisory.summary ?? null,
    details: advisory.details ?? null,
    aliases: asArray(advisory.aliases),
    ...normalizeSeverity(advisory),
    cvss: asArray(advisory.severity),
    published: advisory.published ?? null,
    modified: advisory.modified ?? null,
    references: asArray(advisory.references),
    affected,
    fixedVersions: [...new Set(fixedVersions)],
  };
}

function getStatus({ scannedCount, errors }) {
  if (errors.length === 0) return "success";
  return scannedCount === 0 ? "failed" : "partial";
}

/**
 * Looks up installed npm package versions in OSV. Failures are returned in
 * `errors` and `status`; a dependency that could not be checked has
 * `vulnerabilities: null`, never an empty list.
 */
export async function scanVulnerabilities(dependencies, options = {}) {
  const resolved = resolveOptions(options);

  const versioned = dependencies.filter(({ version }) => version);
  const queries = [
    ...new Map(
      versioned.map(({ name, version }) => {
        const key = getKey({ name, version });
        return [key, { key, name, version }];
      })
    ).values(),
  ];
  const versionErrors = dependencies
    .filter(({ version }) => !version)
    .map(({ id }) => ({ stage: "query", dependencyId: id, message: "Package has no installed version to look up" }));

  const { idsByKey, errors: queryErrors } = await queryAll(queries, resolved);
  const uniqueIds = [...new Set([...idsByKey.values()].flat())];
  const { advisories, errors: advisoryErrors } = await fetchAdvisories(uniqueIds, resolved);

  const results = dependencies.map((dependency) => ({
    dependencyId: dependency.id,
    name: dependency.name,
    version: dependency.version,
    vulnerabilities:
      idsByKey
        .get(getKey(dependency))
        ?.map((id) => normalizeAdvisory(advisories.get(id) ?? { id }, dependency.name)) ?? null,
  }));

  const errors = [...versionErrors, ...queryErrors, ...advisoryErrors];
  const counts = { queryCount: queries.length, scannedCount: idsByKey.size };

  return {
    status: getStatus({ scannedCount: counts.scannedCount, errors }),
    ...counts,
    vulnerabilityCount: results.reduce((total, r) => total + (r.vulnerabilities?.length ?? 0), 0),
    uniqueVulnerabilityCount: uniqueIds.length,
    results,
    errors,
  };
}
