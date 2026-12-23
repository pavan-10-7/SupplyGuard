# Report contract (schema 2.0)

`scan()` in `@supplyguard/core` returns this report, and `validateReport()` checks it.
Change `SCHEMA_VERSION` whenever a change here would break a consumer.

```
Report
  schemaVersion       "2.0"
  riskFormulaVersion  e.g. "0.1-provisional"
  project             { name, version, lockfileVersion, path, scannedAt }
                      path is the folder name unless the absolute path is requested
  dependencies[]      Dependency
  vulnerabilities[]   Vulnerability
  vulnerabilityScan   VulnerabilityScan
  usage[]             Usage, one per dependency
  usageScan           UsageScan
  findings[]          Finding, highest riskScore first
  timings             { parseMs, vulnerabilityMs, usageMs }
  summary             { dependencyCount, vulnerabilityCount, findingCount,
                        vulnerabilityScanStatus, usageScanStatus }

Dependency
  id              install location in the lockfile, e.g. "node_modules/a/node_modules/b"
                  (unique even when the same version is installed twice)
  name            registry name (the real package for npm aliases)
  version         string | null
  direct, dev, optional   booleans
  local           true for file: and linked packages, which are not looked up in OSV
  reachable       false when nothing in the project leads to this package
  depth           1 = direct dependency, null when unreachable
  dependsOn[], dependedOnBy[]   ids
  paths[]         lists of ids: the shortest path through each direct dependency, at most 10.
                  Paths longer than 100 packages are left out
  pathCount       number of direct dependencies that lead here

Vulnerability     one advisory applied to one installed package (an "association")
  id              OSV id
  dependencyId, packageName, version
  summary, details
  aliases[]       CVE ids etc.
  severity        "CRITICAL" | "HIGH" | "MODERATE" | "MEDIUM" | "LOW" | "UNKNOWN"
  severitySource  "database" | "cvss" | "none"
  cvss[]          raw OSV severity entries
  published, modified
  references[]    { type, url }
  affected[]      raw OSV entries for this npm package
  fixedVersions[]

VulnerabilityScan
  status          "success"  everything was checked
                  "partial"  something could not be checked, see errors
                  "failed"   nothing could be checked. Never show this as clean
  queryCount      unique name/version pairs to check
  scannedCount    pairs that were checked
  vulnerabilityCount        associations, equal to vulnerabilities.length
  uniqueVulnerabilityCount  distinct OSV ids
  errors[]        { stage: "query" | "advisory", message }, plus packages[] ("name@version"),
                  dependencyId or vulnerabilityId to say what was affected

Usage
  dependencyId, packageName
  status          "used"          a supported static reference was found
                  "unused"        direct dependency with no reference found; not proof of non-use
                  "not-detected"  transitive dependency with no reference found
                  "unknown"       some source could not be analyzed, or there is none
  usageCount      number of static references, not runtime calls
  evidence[]      { file, line, kind: "import" | "re-export" | "require" | "dynamic-import" }

UsageScan
  status          "success" | "partial" | "failed" | "no-source"
  filesAnalyzed, filesSkipped
  warnings[]      { file, message }

Finding
  findingId       "<vulnerabilityId>:<dependencyId>" (unique)
  vulnerabilityId, dependencyId, packageName, installedVersion, title
  severity        source severity, never changed by the risk engine
  baseScore       starting score from severity
  riskScore       0-100, always baseScore plus the rationale deltas
  riskLevel       "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"
  rationale[]     { factor, delta, reason }
  evidence        { directDependency, usageStatus, usageCount, aliases[], references[] }
```
