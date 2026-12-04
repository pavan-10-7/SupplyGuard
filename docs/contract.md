Report
  schemaVersion   "1.0"
  project         { name, version, path, lockfileVersion, scannedAt }
  dependencies[]  Dependency
  vulnerabilities[] Vulnerability
  usage[]         Usage
  findings[]      Finding
  summary         { dependencyCount, vulnerabilityCount, findingCount }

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
  aliases[]     CVE ids etc.
  summary
  cvssScore     number | null
  severity      "critical" | "high" | "medium" | "low" | "unknown"
  dependencyId  Dependency.id it applies to
  fixedVersions[]
  references[]  urls

Usage                 (owner: Member 3)
  packageName
  status        "used" | "unused" | "unknown"
  evidence[]    { file, line, kind: "import" | "require" | "dynamic-import" }

Finding               (owner: Member 3)
  id
  vulnerabilityId, dependencyId
  usageStatus   "used" | "unused" | "unknown"
  cvssRank, contextualRank
  contextualScore  0-100
  explanation[]    { factor, delta, reason }