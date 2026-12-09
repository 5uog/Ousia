# Threat Model

## Assets and Security Assumptions

Ousia's integrity depends upon the provenance of its distributed executable and the correctness of the calculation engine invoked thereby. Local application state comprises the SQLite database and its associated file repository; compromise of either may affect subsequent calculations or the interpretation of previously retained results. The [Privacy Policy](../../PRIVACY.md) identifies the repositories in which this state and ancillary diagnostic information reside. An adversary with the privileges of the operating-system account can potentially inspect or alter these repositories. Application-level encryption of the database is absent, and Ousia does not establish an independent security boundary against the administrator of the host.

The present implementation furnishes no credential-registration or API credential vault. Credentials entered into arbitrary user-supplied material or furnished in a diagnostic report consequently receive no protection from a dedicated credential-handling facility. Reported diagnostics require inspection before disclosure under the [Security Policy](../../SECURITY.md).

## Execution Boundaries

| Domain               | Enforcement and residual exposure                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Electron Main        | Owns persistence, privileged desktop operations and release acquisition. Compromise of Main affords the privileges of the application process.                                                                                                                            |
| Preload and Renderer | Context isolation, sandboxing, web security and the disabled Node integration constrain Renderer access. The bridge exposes enumerated operations; a compromised Renderer may nevertheless invoke operations permitted by that bridge.                                    |
| IPC ingress          | The Main handler verifies the sender against the designated window and its main frame, including the expected URL. Requests are subject to the versioned IPC validation contract. Correct origin and shape do not establish that a request reflects the user's intention. |
| Native worker        | Calculation requests traverse the worker protocol. The executable is a separate process running under the invoking account; process separation supplies no independent operating-system confinement guarantee.                                                            |
| Local persistence    | Database transactions and file catalog management protect specified consistency properties. They do not authenticate arbitrary files written by another process possessing the requisite filesystem permissions.                                                          |

The source governing these boundaries resides in [`src/app/ipc/`](../../src/app/ipc/), [`src/preload/`](../../src/preload/), [`src/config/ipc/`](../../src/config/ipc/), [`src/runtime/`](../../src/runtime/) and [`src/storage/`](../../src/storage/). Window security preferences and navigation restrictions reside in the desktop configuration and lifecycle code. The release-notes Renderer invokes micromark with dangerous HTML and dangerous protocols disabled; this constrains that particular Markdown rendering path. Other input-processing paths remain subject to their own validation contracts.

## External Acquisition and Distribution

A hostile release listing may supply malformed metadata, withhold artifacts or advertise false digests. The acquisition service restricts the metadata endpoint to the configured GitHub repository and restricts artifact redirects to enumerated HTTPS origins. The exact release and filename are checked against the product's version and platform contract. The authenticated installation path additionally requires the checks set forth in [Update Authentication](update-authentication.md). Failure or suppression of network responses may still prevent discovery of an available release. The verification mechanism does not establish freshness of the release listing.

An attacker who acquires control of the trusted signing key, or who can alter the executable and its embedded public key, may defeat the authenticity guarantee. The signed update contract does not by itself authenticate an installer obtained outside the application or attest the security of the build host. The [Key Management](key-management.md) provisions govern custody of the signing authority. A malicious or compromised dependency may act within the privileges of its consuming process; dependency auditing and static analysis supply evidence for assessment, subject to the coverage of the applicable tools and advisory databases.

## Reporting and Assessment

Security findings are evaluated against the affected revision and the privilege preconditions required to reproduce the defect. Automated findings may require further examination of the actual trust boundary. Substantive vulnerability reports are governed by the confidential procedure in the [Security Policy](../../SECURITY.md).
