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

## Build Provenance

The release workflow generates GitHub Artifact Attestations for the installers, distribution inventories and detached authentication documents in the verified release bundle. Each attestation identifies the SHA-256 digest of the actual subject file. The signing job uploads the authenticated bundle once; the attestation jobs and the publication job download that bundle by the same Actions artifact identifier and require successful archive digest verification.

For each platform and architecture, an additional attestation uses the corresponding installers as subjects and the existing CycloneDX inventory as its predicate (`https://cyclonedx.org/bom`). The workflow supplies the inventory through the pinned action's custom predicate interface to preserve the existing inventory contract.

Publication requires successful completion of every attestation job. Before creating a release or uploading its missing assets, the publication job verifies the authenticated bundle again and requires a valid provenance statement for each file. Verification restricts the signing workflow, source commit, source reference and runner type. The verified signing certificate must identify the current Actions run. The installer inventory predicates must also equal the corresponding authenticated inventory documents. An unsuccessful attestation request, missing evidence or mismatched identity stops the publication job before any release creation or asset upload. A rerun may use evidence from an earlier attempt of the same run only if all subject digests and other verification conditions still agree.

The established release-event trigger can operate on release metadata that has already been published externally. The attestation gate governs this workflow's release creation and asset uploads; it does not retract existing release metadata or attest earlier completed releases retroactively. The application's Ed25519 update authentication and SHA-256 acquisition checks remain in force.

### Independent Verification

Install a current version of the [GitHub CLI](https://cli.github.com/) and authenticate with `gh auth login`. Obtain the distribution file and the corresponding release tag from the official repository. Identify the source commit and source reference of the Release distribution workflow run associated with that release. The commit must agree with the release tag's resolved commit. Replace `FILE`, `COMMIT` and `REF` in the following command with the local filename, full source commit SHA and actual workflow source reference, respectively. For a manual run the reference is the default branch reference, such as `refs/heads/main`; for a release-event run it is the release tag reference.

```sh
gh attestation verify "FILE" --repo 5uog/Ousia --signer-workflow 5uog/Ousia/.github/workflows/release.yml --source-digest COMMIT --source-ref REF --deny-self-hosted-runners --format json
```

Require a successful exit status. In the verified JSON result, inspect `verificationResult.signature.certificate.runInvocationURI` and confirm that it identifies the expected repository and Actions run. Inspect `verificationResult.statement.subject` for the downloaded filename and its SHA-256 digest. The same command applies to the inventory and its detached authentication document.

To verify the installer-to-inventory association, use the installer as the subject and request the CycloneDX predicate:

```sh
gh attestation verify "INSTALLER" --repo 5uog/Ousia --signer-workflow 5uog/Ousia/.github/workflows/release.yml --source-digest COMMIT --source-ref REF --deny-self-hosted-runners --predicate-type https://cyclonedx.org/bom --format json
```

The verified `verificationResult.statement.predicate` must equal the contents of the corresponding downloaded inventory as a JSON value. Its certificate must identify the same Actions run as the provenance verification. Verify the inventory itself with the first command. The original detached authentication documents remain necessary for the application's update trust contract.

### Service Availability

GitHub Artifact Attestations are available for public repositories under the current GitHub Free, Pro and Team plans. Private and internal repositories require GitHub Enterprise Cloud. Legacy plans are unsupported. The official Ousia repository is public. A change in repository visibility or service entitlement must preserve attestation availability for formal distribution; the workflow does not bypass the attestation gate when the service is unavailable. See GitHub's [artifact attestation documentation](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations) for the current service conditions.
