# Repository and Release Protection

## Ruleset Constitution

The [repository Rulesets](https://github.com/5uog/Ousia/settings/rules) shall remain active in conformity with the following prescriptions:

| Ruleset                                                              | Scope and operative restrictions                                                                                                                                                                                                          |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`main-protection`](../../.github/rulesets/main-protection.json)     | Default branch: deletion and non-fast-forward updates prohibited; linear history requisite; no bypass actors.                                                                                                                             |
| [`main-contribution`](../../.github/rulesets/main-contribution.json) | Default branch: pull request, resolved review conversations, current base and thirteen required GitHub Actions checks; zero required approving reviews; squash or rebase merge. Repository administrators alone have always-allow bypass. |
| [`release-tags`](../../.github/rulesets/release-tags.json)           | `refs/tags/v*`: deletion and alteration prohibited without bypass; creation permitted.                                                                                                                                                    |

Any amendment or succession of Rulesets shall preserve uninterrupted protection of the default branch. At least one authorized merge method must remain available. Each required check must correspond to its prescribed context and GitHub Actions source on an ordinary pull request; absence or omission of a required verification affords no dispensation from its acceptance condition. Release-only builds have distinct check contexts. CODEOWNERS designates review responsibility. The contribution bypass remains contingent upon the prevailing ownership and administrative jurisdiction; its exercise confers no dispensation from release acceptance conditions. Correction of an erroneous unpublished tag requires express authorization following investigation. Immutable published tags shall remain unaltered.

Administration write permission is confined to authorized administrative operations and shall never be granted to a release token.

## Actions and Security Services

Default Actions permissions shall be read-only. Actions shall possess no authority to create or approve pull requests; full-length commit SHA pinning is obligatory. Outside contributors' fork workflows require approval and must receive neither write tokens nor secrets. External actions are pinned to forty-character commit identities; local reusable workflows resolve from the caller's commit.

| Execution responsibility                                   | Token authority                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Release source validation, audit, native build and signing | `contents: read`                                           |
| Release attestations                                       | `contents: read`, `id-token: write`, `attestations: write` |
| Release publication                                        | `contents: write`, `attestations: read`                    |
| CodeQL analysis                                            | Analysis-job security-event write permission               |
| Scam Guard                                                 | Moderation-job issue write permission                      |
| Docker publication                                         | `contents: read`, `packages: write` in publication jobs    |

Secret scanning and push protection shall remain operative. Private vulnerability reporting must remain available; the dependency graph and Dependabot alerts shall remain enabled. Push protection intercepts supported secret patterns; it affords no exhaustive credential detection.

The ordinary CI contexts cover five native targets. CodeQL analyzes Actions, JavaScript and TypeScript, and Rust. The Security audit workflow examines npm and Rust dependencies, workflow contracts and fetched Git history on pull requests, default-branch pushes, manual dispatch and its schedule; its ordinary invocation also requires Docker validation. Dependency review examines pull-request changes. The native release calls the Security audit with container auditing excluded. Docker publication invokes the container workflow independently of its other security audits.

Public repository visibility sustains the GitHub Free security and attestation entitlements upon which formal distribution depends. Any alteration of visibility or service plan remains contingent upon preservation of those entitlements under the [applicable service conditions](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations). Attestation unavailability confers no dispensation from verification.

## Protected Environments

The following protected Environments admit deployment exclusively from the branch `main`; tag-based deployment is interdicted. A default-branch alteration requires corresponding deployment restrictions and workflow trigger amendments.

| Environment              | Exclusive or optional secret custody                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `release-signing`        | `OUSIA_UPDATE_SIGNING_KEY` only                                                                                                        |
| `release-publication`    | `OUSIA_RELEASE_POLICY_TOKEN` only                                                                                                      |
| `release-native-windows` | Optional `WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`                                                                                        |
| `release-native-macos`   | Optional `CSC_LINK`, `CSC_KEY_PASSWORD`, `CSC_INSTALLER_LINK`, `CSC_INSTALLER_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` |
| `release-native-linux`   | No secrets                                                                                                                             |
| `docker-publication`     | Optional `OUSIA_DOCKER_VISIBILITY_TOKEN`                                                                                               |

The Proprietor shall be the required reviewer for signing and publication Environments. Administrator bypass of deployment protection is prohibited; self-review remains permissible during sole proprietorship with a solitary reviewer. Equivalent review protection attaches to native-signing Environments entrusted with credentials. Unused native-signing Environments shall remain devoid of secrets. The proprietor shall examine the source revision and operation before approval, withholding authorization from obsolete or untrusted runs. An Environment restricted to `main` remains accessible to other workflows entitled to deploy from that branch.

The designated Environment secrets shall have no repository-level duplicates. Native signing modes and public signer identities belong to repository variables so that packaging and signing resolve an identical policy. Signer identifiers are requisite only for the corresponding authenticated mode. Native credentials enter only the corresponding authenticated build step; its diagnostic output remains in the job log, outside the ordinary tooling-log artifact. `OUSIA_RELEASE_POLICY_TOKEN` shall be a fine-grained token scoped to Ousia with Administration read permission, employed exclusively to ascertain release immutability. Release mutations use the ordinary workflow token.

## Registry Publication Authority

The private container packages designated in the [registry distribution contract](../development/docker.md#registry-distribution) shall remain under the ownership of `5uog`. Each package must subsist before publication and confer effective Write access upon `5uog/Ousia`. An absent package may be constituted through an inert initialization image under the Proprietor's authority; the temporary credential employed for that act shall be restricted to `write:packages` and its requisite `read:packages` scope, with revocation upon completion. Initialization confers no authority to distribute unverified toolchains.

Docker publication requires manual dispatch from `main` in `5uog/Ousia` and the repository variable `OUSIA_DOCKER_PUBLICATION` to equal `true`. Publication jobs are skipped when that authorization is absent. Container validation and vulnerability reporting remain operative independently of that variable. The prescribed container audit certifies completed scans and intact evidence; third-party image vulnerability findings are advisory and remain disclosed in workflow diagnostics. Scanner failures, secret findings, incomplete evidence and functional validation failures preclude publication. The Proprietor retains responsibility for reviewing the reported risks before authorizing private registry distribution. Registry mutations employ `GITHUB_TOKEN` with the prescribed package authority. Where that token cannot ascertain package ownership and private visibility, `OUSIA_DOCKER_VISIBILITY_TOKEN` may supply an owner-authorized classic PAT confined to `read:packages`. Failure to establish either prerequisite precludes publication.

## Release Publication Transaction

Release immutability shall be in force before publication; its effect extends to subsequent releases. Direct administrative publication and tag mutation remain subject to the prescribed authorization, since workflow concurrency governs only Actions executions. Formal publication presupposes actual conformity of server-side protections to the foregoing prescriptions; their declaration in source control supplies no proof of such conformity.

A push to `main` modifying `CHANGELOG.md` triggers Release distribution. A version change alone does not. Manual dispatch from the default branch supports recovery and draft-only preparation (`publish: false`). Repository-wide concurrency serializes release executions across commits. Preflight requires concordance of the checked-out commit, declared version, release document and any extant tag. For an already published version, an automatic run verifies immutable release metadata, the tag and complete expected inventory before terminating without reconstruction or mutation, even after branch advancement; an incomplete or mutable release requires administrative investigation.

Native builds depend upon the prescribed security audit. The publication job requires the authenticated bundle and its verified attestations before draft creation or asset mutation. A draft bearing a foreign commit, divergent metadata or extraneous assets is inadmissible. Each expected filename must occur once, with uploaded state, length and digest concordant with the local candidate. Draft-only dispatch terminates upon successful reconciliation. Publication creates an absent tag at the verified commit without forcing a reference update, renews the draft and inventory checks and publishes by release identifier. Subsequent checks ascertain the immutable flag, resolved tag and complete remote inventory; GitHub issues the immutable release attestation upon publication.

An interrupted upload may leave a partial draft, which the same authenticated candidate may complete by uploading missing files. Conflicting expected assets require explicit `replace-draft` authorization before deletion and re-upload; unexpected assets require investigation. Expiry of the Actions artifact necessitates reconstruction and authentication through a fresh dispatch; a discrepant draft inventory requires replacement authorization. The workflow admits no deletion, replacement or supplementation of published assets or tags.
