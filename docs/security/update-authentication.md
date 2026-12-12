# Update Authentication

## Cryptographic Instrument

The packaged application derives its Ed25519 trust anchor from [`update-public-key.json`](../../src/config/app/data/distribution/update-public-key.json). Each distribution artifact subject to detached authentication is accompanied by a document bearing the suffix prescribed in [`release-source.json`](../../src/config/app/data/distribution/release-source.json). Its `signature` field contains a Base64-encoded signature over the exact UTF-8 bytes of the JSON string in `payload`.

| Payload field | Authenticated particular                                  |
| ------------- | --------------------------------------------------------- |
| `version`     | Candidate product version.                                |
| `name`        | Exact artifact filename.                                  |
| `size`        | Artifact length in bytes.                                 |
| `sha256`      | SHA-256 digest of the artifact.                           |
| `licence`     | Agreement revision and digests of both language editions. |

The publisher derives length and digest from the actual artifact. The envelope and payload must conform to their exact field contracts, and the authentication document remains subject to the configured size limit.

## Acquisition and Admission to Installation

The release listing is acquired from the configured repository. Selection depends upon version eligibility and the expected platform-specific filename; asset metadata must identify the corresponding release URL. The acquisition path rejects credential-bearing URLs and confines artifact redirects to the configured HTTPS origins (`github.com`, `release-assets.githubusercontent.com`, `objects.githubusercontent.com`). Length and SHA-256 digest must agree with the metadata before bytes enter the managed cache.

Where the companion document and trust anchor are available, acquisition verifies the detached signature and correspondence of the authenticated particulars with candidate metadata. The signed licence identity must satisfy its structural contract. A failed download removes its provisional directory. Unsigned bytes may remain available in the cache without installation eligibility; a signature-rejected candidate is excluded from the acquired candidates even where its hash-verified bytes subsist.

Before reservation or installation, the candidate must satisfy the following predicates:

- Version strictly greater than the executing version.
- Filename corresponding to the installed platform and architecture.
- Authentic detached signature over the candidate's identity.
- Agreement between the signed licence identity and locally accepted agreement.
- Correspondence of the actual bytes with the authenticated digest and length.

Reservation copies the artifact into a separate managed directory and verifies the copied bytes. Restored reservations and the launch path undergo renewed authentication. Failure precludes installation through this machinery and is reported through application diagnostics. Installation undertaken independently of the updater requires independent verification.

The publisher implements the detached instrument in [`update-signature.mjs`](../../tooling/automation/build/distribution/update-signature.mjs) and applies it to the candidate bundle in [`release-bundle.mjs`](../../tooling/automation/build/distribution/release-bundle.mjs). Runtime admission is governed by [`src/app/startup/updates/`](../../src/app/startup/updates/).

## Native Distribution Authentication

`OUSIA_NATIVE_RELEASE=true` selects formal packaging policy, including prereleases and Docker distribution builds. Windows and macOS select their native signing scheme independently:

| Repository variable          | Default (including unset or empty) | Authenticated mode |
| ---------------------------- | ---------------------------------- | ------------------ |
| `OUSIA_WINDOWS_SIGNING_MODE` | `none`                             | `authenticode`     |
| `OUSIA_MAC_SIGNING_MODE`     | `none`                             | `developer-id`     |

In `none` mode Windows packaging dispenses with an Ousia Authenticode signature; macOS applies ad-hoc application signing without notarization or an installer certificate. CI disables macOS certificate discovery in that mode. Empty or whitespace-only certificate-link variables are omitted from Electron Builder's environment. The resulting `nativeAuthentication.scheme` is `none`, and platform reputation or Gatekeeper controls may impede installation. No paid native signing credential is requisite for this mode. An unrecognized mode precludes packaging. Selection of an authenticated mode makes the requisite credentials and successful native verification obligatory, without automatic reversion to `none`.

### Windows

`OUSIA_WINDOWS_SIGNER_SHA1` identifies the expected certificate by its forty-digit hexadecimal thumbprint; the file signature employs SHA-256 with timestamping. The runner must possess access to the corresponding private key. Electron Builder's signtool backend admits a certificate file through `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`, or a corresponding certificate in the Windows store where the link is absent. Hardware-backed or remote signing requires a separately provisioned integration.

The NSIS EXE, MSI, application executable and Rust worker must bear embedded signatures identifying the stipulated signer. Other EXE, DLL and NODE files within the unpacked distribution require valid timestamped embedded signatures. Catalog-only signatures, invalid trust chains, hash mismatch and absent timestamps preclude collection.

### macOS

| Repository variable              | Required value in `developer-id` mode                  |
| -------------------------------- | ------------------------------------------------------ |
| `OUSIA_MAC_APPLICATION_IDENTITY` | Full Developer ID Application certificate common name. |
| `OUSIA_MAC_INSTALLER_IDENTITY`   | Full Developer ID Installer certificate common name.   |
| `APPLE_TEAM_ID`                  | Ten-character uppercase alphanumeric team identifier.  |

CI supplies application and installer certificate credentials through the corresponding protected Environment, with Apple ID credentials for notarization. Local formal builds may additionally employ supported App Store Connect API credentials or a notary keychain profile. Electron Builder receives the identity without its Developer ID type prefix; verification requires the full configured common name.

Hardened runtime is mandatory. The entitlement file authorizes JIT execution for V8 and inherited executable components; it grants no entitlement for unsigned executable memory, disabled library validation or debugger attachment. Collection requires the application and worker to satisfy the designated application signer and team, the PKG to bear the designated installer signer, and native verification, Gatekeeper assessment and stapled-ticket validation to succeed. Installer licence resources and hooks remain operative.

### Linux and Cross-Target Collection

Linux formal packaging declares `ed25519`; authentication of the resulting AppImage still requires detached signing of its final bytes. Whenever native signing or notarization applies, it precedes distribution fingerprinting and inventory generation. Collection verifies actual installer digests against the build report and requires concordance with the configured policy; authenticated modes repeat the native verification on the corresponding runner. The signing job independently resolves the expected policy and rejects missing formal policy or discrepant scheme or signer before signing the bundle. Detached Ed25519 authentication remains mandatory for every release mode.

## Distribution Inventory

Formal packaging produces a CycloneDX 1.6 JSON inventory for each target. Installer records bind exact length and SHA-256 digest; dependency records distinguish locked packages from identities observed in ASAR, Electron and the target-specific worker dependency graph. Regular files in the unpacked distribution are fingerprinted without traversing symbolic links. Coverage does not independently establish the provenance of every bundled module or installer-internal resource. The inventory itself receives detached authentication; its installer records must agree with the corresponding actual bytes. Enumeration of a constituent affords no proof of its freedom from vulnerabilities.

## Build Provenance

The signing job uploads the authenticated bundle once. Subsequent attestation and publication jobs acquire that same artifact identifier and verify the archive digest. GitHub Artifact Attestations bind every installer, inventory and detached authentication document to its actual subject digest. Additional attestations associate each installer with the corresponding CycloneDX predicate (`https://cyclonedx.org/bom`).

Publication requires successful attestation jobs and renewed bundle verification before any draft mutation. Each subject must have valid provenance restricted to the prescribed workflow, source commit, source reference and runner type; its signing certificate must identify the current Actions run. The installer predicates must equal their authenticated inventories as JSON values. An absent or discrepant attestation precludes publication. Earlier attempts of the same run may supply evidence only where every verification condition still agrees.

## Independent Verification

Authenticate a current [GitHub CLI](https://cli.github.com/) with `gh auth login`. Obtain the file and release tag from the official repository; resolve the source commit and reference of the corresponding Release distribution workflow. The commit must equal the resolved tag. Substitute the actual values for `FILE`, `COMMIT` and `REF` (`refs/heads/main` for current default-branch runs; historical tag-triggered runs may differ):

```sh
gh attestation verify "FILE" --repo 5uog/Ousia --signer-workflow 5uog/Ousia/.github/workflows/release.yml --source-digest COMMIT --source-ref REF --deny-self-hosted-runners --format json
```

Require successful termination, inspect `verificationResult.signature.certificate.runInvocationURI` for the expected repository and run, and compare `verificationResult.statement.subject` with the downloaded filename and digest. Apply the same command to the inventory and detached authentication document. For the installer-to-inventory association:

```sh
gh attestation verify "INSTALLER" --repo 5uog/Ousia --signer-workflow 5uog/Ousia/.github/workflows/release.yml --source-digest COMMIT --source-ref REF --deny-self-hosted-runners --predicate-type https://cyclonedx.org/bom --format json
```

The verified `verificationResult.statement.predicate` must equal the authenticated inventory as a JSON value, and its certificate must identify the same Actions run as the provenance statement. Detached authentication documents remain requisite to the application's update contract.
