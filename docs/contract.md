Report
  schemaVersion   "1.0"
  project         { name, version, path, lockfileVersion, scannedAt }
  dependencies[]  Dependency
  vulnerabilities[] Vulnerability
  vulnerabilityScan VulnerabilityScan
  usage[]         Usage
  findings[]      Finding
  summary         { dependencyCount, vulnerabilityCount, findingCount,
                    vulnerabilityScanStatus }

Dependency            (owner: Member 1)
  id            "name@version"  (unique key used everywhere else)
  name, version
  direct        boolean
  dev           boolean
  depth         number (1 = direct dependency)
  dependsOn[]   ids
  dependedOnBy[] ids
  paths[]       arrays of ids, root -> this package (the exposure paths)

Vulnerability         (owner: Member 2)
  id            OSV id (e.g. GHSA-xxxx)
  dependencyId  Dependency.id it applies to
  packageName, version
  summary, details
  aliases[]     CVE ids etc.
  severity      source severity label, not modified by the risk engine
  cvss          CVSS data as supplied by OSV
  published, modified
  references[]
  affected[]    affected package/range/version data from OSV

VulnerabilityScan     (owner: Member 2)
  status        "success" | "partial" | "failed"
  scannedCount  unique package/version queries
  vulnerabilityCount
  errors[]

Usage                 (owner: Member 3) one per dependency
  dependencyId  Dependency.id (the risk engine joins on this)
  packageName
  status        "used" | "unused" | "not-detected" | "unknown"
                "unused" = direct dependency with no detected static reference;
                it is not proof of non-use
  usageCount    number of static references, not runtime calls
  evidence[]    { file, line, kind: "import" | "re-export" | "require" | "dynamic-import" }

Finding               (owner: Member 3) sorted by riskScore, highest first
  findingId     "vulnerabilityId:dependencyId" (unique)
  vulnerabilityId, dependencyId
  packageName, installedVersion
  title
  severity      source severity, "UNKNOWN" when missing
  baseScore     starting score from severity
  riskScore     0-100, equals baseScore + sum of rationale deltas
  riskLevel     "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"
  rationale[]   { factor, delta, reason }
  evidence      { directDependency, usageStatus, usageCount, aliases[], references[] }

Risk formula (provisional heuristic, not a CVSS score or a probability)
  base          CRITICAL 90, HIGH 75, MODERATE/MEDIUM 50, LOW 25, unknown 35
  direct        +10
  transitive    -5
  used          +10
  unused        -10 (direct dependencies only)
  usage unknown 0
  more than 5 static references  +5
  clamp         0-100
  levels        CRITICAL 85+, HIGH 65-84, MEDIUM 40-64, LOW 0-39
