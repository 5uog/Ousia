# Update Authentication

## Trust Anchor and Manifest Identity

The packaged application derives its update trust anchor from [`update-public-key.json`](../../src/config/app/data/distribution/update-public-key.json). The release publisher produces a separate authentication document for each installer, using the suffix specified by [`release-source.json`](../../src/config/app/data/distribution/release-source.json). The document contains a JSON string named `payload` and a Base64-encoded Ed25519 signature named `signature`. The signature covers the exact UTF-8 bytes of the payload string.

The payload has five fields:

| Field     | Authenticated particular                                     |
| --------- | ------------------------------------------------------------ |
| `version` | Product version of the candidate release.                    |
| `name`    | Exact distribution filename.                                 |
| `size`    | Artifact length in bytes.                                    |
| `sha256`  | SHA-256 digest of the artifact.                              |
| `licence` | Agreement revision and digests of the two language editions. |

The publication mechanism obtains the digest and byte length from the actual installer. The signing implementation also checks the identity of the accepted private key by deriving its public counterpart and comparing it with the configured public key. Release-bundle collection and verification compare installer fingerprints with the recorded build report; existing remote artifacts are not overwritten when their recorded identities conflict.

## Acquisition and Authentication

Release selection requires a supported version and the expected platform-specific asset name. Asset metadata must identify the corresponding release URL. Acquisition checks the byte length and SHA-256 digest against the metadata before admitting the downloaded file into the cache. The download implementation refuses redirects outside its configured origins and rejects URLs containing user credentials. These checks establish correspondence with the metadata, which is insufficient to confer installation authority without an authentic signature.

Where a companion signature document and a trust anchor are available, the acquisition path checks the exact envelope and payload fields and verifies the Ed25519 signature. The signed version, filename, byte length and digest must equal the candidate metadata. The license identity must satisfy the application's structural contract. The authentication document is subject to the configured size limit.

The installer authenticates the candidate again before reservation and installation. The candidate version must exceed the installed version; its filename must correspond to the installed platform and architecture. The signed license identity must match the locally accepted agreement, and the artifact is checked again for correspondence with its authenticated length and digest. Reservation copies the installer into a separate managed directory and verifies the copied bytes before retaining the reservation. Restored reservations and the actual launch path are subject to the installer authentication contract.

## Failure Semantics and Limitations

A failed acquisition removes its provisional directory. A failed signature check may leave hash-verified bytes in the cache for diagnostic or manual retrieval purposes, but the failed candidate is omitted from the acquired installation candidates. An unsigned download may likewise remain accessible without qualifying for automatic installation. An invalid or incompatible license identity precludes installation through the authenticated update machinery. The updater reports failures through the existing application diagnostic mechanisms.

The Ed25519 signature authenticates an installer relative to the public key embedded in the executing application. It does not authenticate the host, establish that the source code was benign, or constitute an operating-system code-signing certificate. Version comparison precludes an authenticated automatic downgrade relative to the executing version; the release service can still withhold newer versions. There is no implemented remote revocation list or automatic replacement of the embedded trust anchor. Manual installation outside this update path is governed by the protections of the respective installation environment and any independent verification performed by the recipient.

The implementation is in [`tooling/build/src/distribution/update-signature.mjs`](../../tooling/build/src/distribution/update-signature.mjs), [`tooling/build/src/distribution/release-bundle.mjs`](../../tooling/build/src/distribution/release-bundle.mjs), and [`src/app/startup/updates/`](../../src/app/startup/updates/).

## Distribution Inventory

The formal packaging procedure generates a CycloneDX 1.6 JSON inventory for each platform and architecture. Its installer records contain the SHA-256 digest and length of the corresponding installer files. The dependency inventory distinguishes lockfile entries from package identities observed within the ASAR archive, the Electron runtime and the target-specific native worker dependency graph. The unpacked distribution's regular files are individually fingerprinted. The inventory does not independently resolve the provenance of every bundled JavaScript module or the contents of installer-internal resources. Symbolic links are not traversed.

The release bundle retains the inventory alongside its installers and subjects the inventory to the same detached-signature procedure. Collection and verification compare the installer records against the actual installer bytes. The inventory supplies constituent information and does not establish the absence of vulnerabilities in the enumerated components.
