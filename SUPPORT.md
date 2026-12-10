# Support Policy

## Admissible Execution Environments

Technical examination pertains principally to the current published release, including a release candidate, and the current development revision. Continued maintenance of superseded versions remains at the maintainer's discretion. Reports concerning independently compiled executables or other execution environments may be considered where the relevant circumstances are ascertainable.

| Operating system | Architecture | Distribution format |
| ---------------- | ------------ | ------------------- |
| Windows          | x64          | EXE (NSIS), MSI     |
| macOS            | x64, arm64   | PKG                 |
| Linux            | x64, arm64   | AppImage            |

Actual availability is established by the [published releases](https://github.com/5uog/Ousia/releases), whose release documents are indexed in [CHANGELOG.md](CHANGELOG.md). Compatibility with individual operating system revisions or Linux distributions remains subject to empirical verification.

## Defect Reports

Submit ordinary defects through the [issue forms](https://github.com/5uog/Ousia/issues/new/choose), appending supplementary evidence to an extant issue where appropriate. The following particulars delimit the conditions of reproduction; disclose any that cannot be ascertained.

| Particular              | Required evidence                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Executable identity     | Complete product version; OS revision; host and executable architectures; distribution filename and acquisition source.                                           |
| Source compilation      | Source revision; build procedure; local alterations.                                                                                                              |
| Installation or startup | Initial installation or upgrade; stage of failure; pertinent installer or startup diagnostics.                                                                    |
| Update                  | Installed and intended versions; distribution format; channel; initiation mode; relevant settings; failed stage and subsequent launch outcome.                    |
| Functional defect       | Antecedent state; reproducible operations; expected behavior and its grounds; observed deviation; relevant settings and recurrence conditions.                    |
| Numerical discrepancy   | Calculation identity; inputs with units and assumptions; observed result at available precision; independent derivation and intermediate values where obtainable. |
| Localization            | Language; affected interface; observed wording or omission; intended meaning or proposed correction.                                                              |

A suspected numerical defect remains admissible in the absence of an independently established reference result.

## Diagnostic Evidence

**Settings → Debug → Build and Diagnostic Information → Copy build information** places the available executable and runtime identification particulars on the clipboard. Where ascertainable, the record identifies packaging status and compilation provenance (Git revision, source-tree status and compilation time), runtime versions, IPC and worker protocol versions and the worker's SHA-256 digest. Unavailable fields are omitted. Where startup precludes retrieval, furnish the ascertainable identity particulars from the preceding table. **Logs → Export logs** writes a JSON snapshot of the retained event stream, including entries suppressed by the prevailing display filters.

Before submission, expurgate confidential particulars from diagnostic material and screenshots. The exclusion extends to the following material:

- Credentials and private keys.
- Identifying local paths and personal or household identifiers.
- Financial records and unredacted databases or backups.

Where reproduction depends upon private inputs, substitute synthetic values preserving the material conditions of the defect.

## Extent of Assistance

The extent of technical examination depends upon evidentiary sufficiency and the resources available to the maintainer. No determinate response or remediation interval is stipulated; independently subsisting statutory and contractual entitlements remain unaffected.
