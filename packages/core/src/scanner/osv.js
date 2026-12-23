
const OSV_QUERY_BATCH_URL = "https://api.osv.dev/v1/querybatch";

const DEFAULT_BATCH_SIZE = 100;
const DEFAULT_TIMEOUT_MS = 15000;

function getPackageName(dependency) {
  return dependency.name;
}

function normalizeVulnerability(vulnerability) {
  return {
    id: vulnerability.id,
    summary: vulnerability.summary ?? "",
    details: vulnerability.details ?? "",
    aliases: vulnerability.aliases ?? [],
    severity: vulnerability.database_specific?.severity ?? null,
    cvss: vulnerability.severity ?? [],
    published: vulnerability.published ?? null,
    modified: vulnerability.modified ?? null,
    references: (vulnerability.references ?? []).map(
      (reference) => reference.url
    ),
    affected: (vulnerability.affected ?? []).map((item) => ({
      package: item.package,
      ranges: item.ranges ?? [],
      versions: item.versions ?? [],
    })),
  };
}

function createQueries(dependencies) {
  const uniqueDependencies = new Map();

  for (const dependency of dependencies) {
    if (!dependency.name || !dependency.version) continue;

    const key = `${dependency.name}@${dependency.version}`;

    if (!uniqueDependencies.has(key)) {
      uniqueDependencies.set(key, dependency);
    }
  }

  return [...uniqueDependencies.values()];
}

async function requestBatch(queries, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(OSV_QUERY_BATCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ queries }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`OSV API returned HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data.results)) {
      throw new Error("Invalid OSV response: missing results array");
    }

    return data.results;
  } finally {
    clearTimeout(timeout);
  }
}

export async function scanVulnerabilities(
  dependencies,
  {
    fetchImpl = globalThis.fetch,
    batchSize = DEFAULT_BATCH_SIZE,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = {}
) {
  if (!Array.isArray(dependencies)) {
    throw new TypeError("dependencies must be an array");
  }

  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch is unavailable in this Node.js environment");
  }

  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new TypeError("batchSize must be a positive integer");
  }

  const uniqueDependencies = createQueries(dependencies);

  const report = {
    status: "success",
    scannedCount: uniqueDependencies.length,
    vulnerabilityCount: 0,
    results: [],
    errors: [],
  };

  for (let i = 0; i < uniqueDependencies.length; i += batchSize) {
    const batch = uniqueDependencies.slice(i, i + batchSize);

    const queries = batch.map((dependency) => ({
      package: {
        name: getPackageName(dependency),
        ecosystem: "npm",
      },
      version: dependency.version,
    }));

    try {
      const results = await requestBatch(
        queries,
        fetchImpl,
        timeoutMs
      );

      if (results.length !== batch.length) {
        throw new Error("OSV returned an unexpected number of results");
      }

      results.forEach((result, index) => {
        const dependency = batch[index];

        const vulnerabilities = (result.vulns ?? []).map(
          normalizeVulnerability
        );

        report.results.push({
          dependencyId: dependency.id,
          name: dependency.name,
          version: dependency.version,
          vulnerabilities,
        });

        report.vulnerabilityCount += vulnerabilities.length;
      });
    } catch (error) {
      report.status = "partial";

      report.errors.push({
        batchStart: i,
        message: error.message,
      });

      // Preserve the dependencies that could not be checked.
      batch.forEach((dependency) => {
        report.results.push({
          dependencyId: dependency.id,
          name: dependency.name,
          version: dependency.version,
          vulnerabilities: [],
          scanStatus: "failed",
        });
      });
    }
  }

  if (report.errors.length === Math.ceil(
    uniqueDependencies.length / batchSize
  ) && uniqueDependencies.length > 0) {
    report.status = "failed";
  }

  return report;
}
