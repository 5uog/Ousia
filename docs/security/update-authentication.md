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

The publication mechanism obtains the digest and byte length from the actual installer. The signing implementation also checks the identity of the accepted private key by deriving its public counterpart and comparing it with the configured public key. Release-bundle collection and verification compare installer fingerprints with the recorded build report; existing published artifacts are never modified.

## Acquisition and Authentication

Release selection requires a supported version and the expected platform-specific asset name. Asset metadata must identify the corresponding release URL. Acquisition checks the byte length and SHA-256 digest against the metadata before admitting the downloaded file into the cache. The download implementation refuses redirects outside its configured origins and rejects URLs containing user credentials. These checks establish correspondence with the metadata, which is insufficient to confer installation authority without an authentic signature.

Where a companion signature document and a trust anchor are available, the acquisition path checks the exact envelope and payload fields and verifies the Ed25519 signature. The signed version, filename, byte length and digest must equal the candidate metadata. The license identity must satisfy the application's structural contract. The authentication document is subject to the configured size limit.

The installer authenticates the candidate again before reservation and installation. The candidate version must exceed the installed version; its filename must correspond to the installed platform and architecture. The signed license identity must match the locally accepted agreement, and the artifact is checked again for correspondence with its authenticated length and digest. Reservation copies the installer into a separate managed directory and verifies the copied bytes before retaining the reservation. Restored reservations and the actual launch path are subject to the installer authentication contract.

## Failure Semantics and Limitations

A failed acquisition removes its provisional directory. A failed signature check may leave hash-verified bytes in the cache for diagnostic or manual retrieval purposes, but the failed candidate is omitted from the acquired installation candidates. An unsigned download may likewise remain accessible without qualifying for automatic installation. An invalid or incompatible license identity precludes installation through the authenticated update machinery. The updater reports failures through the existing application diagnostic mechanisms.

The Ed25519 signature authenticates an installer relative to the public key embedded in the executing application. It does not authenticate the host, establish that the source code was benign, or constitute an operating-system code-signing certificate. Version comparison precludes an authenticated automatic downgrade relative to the executing version; the release service can still withhold newer versions. There is no implemented remote revocation list or automatic replacement of the embedded trust anchor. Manual installation outside this update path is governed by the protections of the respective installation environment and any independent verification performed by the recipient.

The implementation is in [`tooling/build/src/distribution/update-signature.mjs`](../../tooling/build/src/distribution/update-signature.mjs), [`tooling/build/src/distribution/release-bundle.mjs`](../../tooling/build/src/distribution/release-bundle.mjs), and [`src/app/startup/updates/`](../../src/app/startup/updates/).

## Native Distribution Authentication

The formal release matrix sets `OUSIA_NATIVE_RELEASE=true` for the packaging procedure. This selects the formal distribution policy even when no operating-system certificate is available. Ordinary development builds retain their existing configuration. The policy also applies to prereleases distributed through the Release distribution workflow.

Native signing is opt-in independently for Windows and macOS. Unset or empty mode variables select `none`; an explicit `none` has the same effect. The following modes are supported:

| Repository variable          | Default | Optional authenticated mode |
| ---------------------------- | ------- | --------------------------- |
| `OUSIA_WINDOWS_SIGNING_MODE` | `none`  | `authenticode`              |
| `OUSIA_MAC_SIGNING_MODE`     | `none`  | `developer-id`              |

In the default mode, Windows packaging does not require or apply an Ousia Authenticode signature. MacOS uses the existing ad-hoc application signing configuration, disables notarization and does not require an installer certificate. The CI runner disables macOS certificate auto-discovery in this mode. Empty or whitespace-only certificate link variables are omitted from the Electron Builder process environment so that an absent certificate cannot be interpreted as a filesystem path. Nonempty certificate links are retained. These builds record `nativeAuthentication.scheme` as `none`, which makes no assertion of a trusted native publisher. Windows SmartScreen and macOS Gatekeeper may display warnings or restrict installation or execution. The detached Ed25519 authentication of the final release assets remains mandatory, irrespective of the selected native signing mode.

No paid code-signing service, certificate purchase or Apple Developer Program membership is needed to select the default mode. The existing release update key, workflow permissions, artifact attestations and immutable publication policy are still required. Selecting an authenticated mode is an explicit decision: missing or invalid credentials, an unrecognized mode, or a failed native verification stops the corresponding build. A selected authenticated mode never falls back automatically to `none`.

When Windows Authenticode is selected, the procedure requires a trusted signer with a SHA-1 certificate thumbprint recorded in the repository variable `OUSIA_WINDOWS_SIGNER_SHA1`. This thumbprint identifies the certificate; the file signature uses SHA-256 and a timestamp. The Windows runner must have access to the corresponding private key. The supported Electron Builder signtool configuration uses `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` for a certificate file, or the corresponding certificate in the Windows certificate store when the link is absent. A hosted runner without an accessible signing key cannot complete this procedure. Hardware-backed and remote signing backends require a separately configured signing integration; this procedure does not provision those services.

The build requires signatures for the NSIS EXE, MSI, the application executable and the Rust worker. Their embedded signatures must identify the configured certificate. Other EXE, DLL and NODE files within the unpacked distribution must have valid, timestamped embedded signatures. The Windows verification uses the native Authenticode trust result; a catalog-only signature, invalid chain, hash mismatch or missing timestamp prevents collection.

When macOS Developer ID signing is selected, configure `OUSIA_MAC_APPLICATION_IDENTITY` and `OUSIA_MAC_INSTALLER_IDENTITY` as the full Developer ID certificate common names and `APPLE_TEAM_ID` as the ten-character team identifier. The CI build uses `CSC_LINK`, `CSC_KEY_PASSWORD`, `CSC_INSTALLER_LINK` and `CSC_INSTALLER_KEY_PASSWORD` for the application and installer identities, and `APPLE_ID` and `APPLE_APP_SPECIFIC_PASSWORD` for notarization. Local formal builds may also use the supported App Store Connect API credentials or a configured notary keychain profile. The pinned Electron Builder version resolves certificate qualifiers without the Developer ID type prefix; the post-build checks use the full common names. Store the optional native signing secrets in their respective protected Environments as prescribed by the [Repository and Release Protection](repository-protection.md) contract. Native credentials are passed to the corresponding platform build step only when its authenticated mode is selected. They are not supplied to the detached update signing or publication job.

The Developer ID application must use the hardened runtime. The explicit entitlement file grants only JIT execution to support Electron's V8 runtime, and is applied to the application and its inherited executable components. No entitlement permits unsigned executable memory, disabled library validation or debugger attachment. The application bundle and worker must satisfy the configured Developer ID Application identity and team requirement. The PKG must carry the configured Developer ID Installer certificate. Native code-signature verification, Gatekeeper assessment and stapled notarization ticket validation are required before collection. The existing installer license resources and hooks remain in use.

On Linux, AppImage authentication continues to use the existing detached Ed25519 signature and SHA-256 inventory. No operating-system certificate or new public-key trust anchor is assumed. A Linux build report identifies this policy; the release signing and verification procedures must still generate and verify the detached signature over the final bytes.

Native signing and notarization, when selected, finish before the distribution fingerprint, SBOM and any local detached update signatures are generated. Collection requires a report matching the configured release policy and checks the final installer digests. For an authenticated mode it repeats the native signature checks on the corresponding runner. The release signing job independently resolves the expected policy from the repository variables and compares each complete report against it before verifying inventory and installer bytes and producing the detached signatures. A development report without a formal policy, or a report with an unexpected scheme or signer, is rejected. The native identity and the embedded Ed25519 update key are independent trust anchors; success in either procedure cannot replace the other. The existing updater's verification contract is unchanged. No certificate, private key or notarization result is assumed to exist merely because the configuration has been defined.

## Distribution Inventory

The formal packaging procedure generates a CycloneDX 1.6 JSON inventory for each platform and architecture. Its installer records contain the SHA-256 digest and length of the corresponding installer files. The dependency inventory distinguishes lockfile entries from package identities observed within the ASAR archive, the Electron runtime and the target-specific native worker dependency graph. The unpacked distribution's regular files are individually fingerprinted. The inventory does not independently resolve the provenance of every bundled JavaScript module or the contents of installer-internal resources. Symbolic links are not traversed.

The release bundle retains the inventory alongside its installers and subjects the inventory to the same detached-signature procedure. Collection and verification compare the installer records against the actual installer bytes. The inventory supplies constituent information and does not establish the absence of vulnerabilities in the enumerated components.

## Build Provenance

The release workflow generates GitHub Artifact Attestations for the installers, distribution inventories and detached authentication documents in the verified release bundle. Each attestation identifies the SHA-256 digest of the actual subject file. The signing job uploads the authenticated bundle once; the attestation jobs and the publication job download that bundle by the same Actions artifact identifier and require successful archive digest verification.

For each platform and architecture, an additional attestation uses the corresponding installers as subjects and the existing CycloneDX inventory as its predicate (`https://cyclonedx.org/bom`). The workflow supplies the inventory through the pinned action's custom predicate interface to preserve the existing inventory contract.

Publication requires successful completion of every attestation job. Before creating a draft or modifying its assets, the publication job verifies the authenticated bundle again and requires a valid provenance statement for each file. Verification restricts the signing workflow, source commit, source reference and runner type. The verified signing certificate must identify the current Actions run. The installer inventory predicates must also equal the corresponding authenticated inventory documents. An unsuccessful attestation request, missing evidence or mismatched identity stops the publication job before any draft creation or asset mutation. A rerun may use evidence from an earlier attempt of the same run only if all subject digests and other verification conditions still agree.

## Immutable Publication

The Release distribution workflow starts automatically when a push to `main` changes `CHANGELOG.md`. Synchronizing the index after saving the versioned release document constitutes the automatic release trigger. A version update alone does not start distribution. Manual dispatches from the default branch remain available for recovery and draft-only preparation. Automatic runs publish after verification and cannot replace conflicting draft assets. A repository-wide concurrency group serializes release executions even when different commits declare the same product version. Before a new build, the checked-out commit, declared version, release document and any extant tag must agree. An automatic run for an already published version verifies the existing immutable release metadata, tag and complete expected inventory, then stops without rebuilding or modifying the release, even if the branch has advanced. Incomplete or mutable published releases require separate administrative investigation.

The proprietor must enable immutable releases in the repository settings before publication. The `release-publication` GitHub Environment must contain `OUSIA_RELEASE_POLICY_TOKEN`, a repository-scoped credential with Administration read permission for the immutable-release settings endpoint. Restrict Environment access to authorized release personnel. The credential is used solely to read the protection setting; the job uses its ordinary workflow token for release mutations. Restrict direct release publication and tag modification outside the workflow, including administrative access, because the repository-wide Actions concurrency group governs workflow executions only.

The Security audit must succeed before the five native targets complete the CI and distribution procedure. The signing and attestation jobs authenticate the full candidate inventory before the publication job can create a draft. Each expected filename must occur once; the remote asset's uploaded state, length and SHA-256 digest must match the local authenticated candidate. A draft with a foreign commit, divergent release metadata or unexpected assets is rejected. After successful reconciliation, a draft-only dispatch stops without publishing. A publication dispatch creates an absent tag at the verified commit without forcing any reference update, repeats the draft and inventory checks, and publishes that draft by its release identifier. The job checks the immutable flag, resolved tag and complete remote inventory again after publication. GitHub generates the immutable release attestation upon publication.

A failed upload may leave a partial draft. The same signed bundle can resume it by uploading only missing files. Conflicting expected assets in a draft require the explicit `replace-draft` input; this permits deletion and re-upload of those assets after verification of the newly built candidate. Unexpected assets require manual investigation. Published assets and tags are never deleted, replaced or supplemented by this workflow. If the signed Actions artifact has expired, a fresh dispatch must reconstruct and authenticate the candidate; a changed draft inventory requires the same explicit replacement authorization. The application's existing detached signature, filename and version contracts remain in force.

### Independent Verification

Install a current version of the [GitHub CLI](https://cli.github.com/) and authenticate with `gh auth login`. Obtain the distribution file and the corresponding release tag from the official repository. Identify the source commit and source reference of the Release distribution workflow run associated with that release. The commit must agree with the release tag's resolved commit. Replace `FILE`, `COMMIT` and `REF` in the following command with the local filename, full source commit SHA and actual workflow source reference, respectively. For the current workflow the reference is the default branch reference, such as `refs/heads/main`. Historical release-event attestations may identify a tag reference.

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
