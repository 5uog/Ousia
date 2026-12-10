# Repository and Release Protection

## Ruleset Constitution

Configure [repository Rulesets](https://github.com/5uog/Ousia/settings/rules) in their active state. The following JSON definitions prescribe their respective jurisdiction:

| Ruleset                                                              | Scope and operative restrictions                                                                                                                                                                                                          |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`main-protection`](../../.github/rulesets/main-protection.json)     | Default branch: deletion and non-fast-forward updates prohibited; linear history requisite; no bypass actors.                                                                                                                             |
| [`main-contribution`](../../.github/rulesets/main-contribution.json) | Default branch: pull request, resolved review conversations, current base and thirteen required GitHub Actions checks; zero required approving reviews; squash or rebase merge. Repository administrators alone have always-allow bypass. |
| [`release-tags`](../../.github/rulesets/release-tags.json)           | `refs/tags/v*`: deletion and alteration prohibited without bypass; creation permitted.                                                                                                                                                    |

Activate the contribution Ruleset before removing duplicated contribution restrictions from the history Ruleset. Enable at least one authorized merge method in repository settings. Verify each prescribed check's exact context and GitHub Actions source on an ordinary pull request; an unavailable check warrants investigation, and a skipped check cannot be accepted as a substitute for failed verification. Release-only builds have distinct check contexts. CODEOWNERS continues to designate review responsibility. Reassess the administrator's contribution bypass before transferring ownership or extending administrative access. That bypass carries no dispensation from the release acceptance conditions; the proprietor must scrutinize workflow changes and failed checks before authorization. An incorrect unpublished tag requires investigation and express authorization before any administrative correction of its protection; immutable published tags shall remain unaltered.

The JSON definitions may be imported through the Rulesets interface or submitted as REST request bodies (`POST /repos/5uog/Ousia/rulesets`; `PUT /repos/5uog/Ousia/rulesets/{ruleset_id}` for an existing definition after confirming its identity). For interface-only replacement, rename the extant history Ruleset temporarily, import its successor and confirm active protection before deleting the superseded definition. Administration write permission is confined to authorized administrative operations and shall never be granted to a release token.

## Actions and Security Services

In **Settings → Actions → General**, select read-only default permissions, prohibit Actions from creating or approving pull requests and require full-length commit SHA pinning. Outside contributors' fork workflows require approval and must receive neither write tokens nor secrets. External actions are pinned to forty-character commit identities; local reusable workflows resolve from the caller's commit.

| Execution responsibility                                   | Token authority                                            |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Release source validation, audit, native build and signing | `contents: read`                                           |
| Release attestations                                       | `contents: read`, `id-token: write`, `attestations: write` |
| Release publication                                        | `contents: write`, `attestations: read`                    |
| CodeQL analysis                                            | Analysis-job security-event write permission               |
| Scam Guard                                                 | Moderation-job issue write permission                      |
| Docker publication                                         | `contents: read`, `packages: write` in publication jobs    |

In **Settings → Advanced Security** (or **Code security and analysis**), activate secret scanning, push protection, private vulnerability reporting, the dependency graph and Dependabot alerts. Verify the private reporting facility's availability. Push protection intercepts supported secret patterns; it affords no exhaustive credential detection.

The ordinary CI contexts cover five native targets. CodeQL analyzes Actions, JavaScript and TypeScript, and Rust. The Security audit workflow examines npm and Rust dependencies, workflow contracts and fetched Git history on pull requests, default-branch pushes, manual dispatch and its schedule; its ordinary invocation also requires Docker validation. Dependency review examines pull-request changes. The native release calls the Security audit with container auditing excluded. Docker publication invokes the container workflow independently of its other security audits.

Retain public repository visibility to preserve the GitHub Free security and attestation entitlements upon which formal distribution depends. Private or internal repository attestation requires GitHub Enterprise Cloud; consult the [service conditions](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations) before any visibility or plan change. Attestation unavailability confers no dispensation from verification.

## Protected Environments

In [Settings → Environments](https://github.com/5uog/Ousia/settings/environments), constitute the following Environments before invoking the corresponding protected operations. Select **Selected branches and tags** with a single Branch rule for `main` and no Tag rule. A default-branch alteration requires corresponding deployment restrictions and workflow trigger amendments.

| Environment              | Exclusive or optional secret custody                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `release-signing`        | `OUSIA_UPDATE_SIGNING_KEY` only                                                                                                        |
| `release-publication`    | `OUSIA_RELEASE_POLICY_TOKEN` only                                                                                                      |
| `release-native-windows` | Optional `WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`                                                                                        |
| `release-native-macos`   | Optional `CSC_LINK`, `CSC_KEY_PASSWORD`, `CSC_INSTALLER_LINK`, `CSC_INSTALLER_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` |
| `release-native-linux`   | No secrets                                                                                                                             |
| `docker-publication`     | Optional `OUSIA_DOCKER_VISIBILITY_TOKEN`                                                                                               |

Designate the proprietor as required reviewer for signing and publication Environments, including Docker publication. Disable administrator bypass of deployment protection; leave **Prevent self-review** disabled during sole proprietorship with a solitary reviewer. Apply equivalent review protection to native-signing Environments holding credentials. Unused native-signing Environments shall remain devoid of secrets. The proprietor shall examine the source revision and operation before approval, withholding authorization from obsolete or untrusted runs. An Environment restricted to `main` remains accessible to other workflows entitled to deploy from that branch.

Remove repository-level duplicates of the designated secrets. Native signing modes and public signer identities belong in [Repository variables](https://github.com/5uog/Ousia/settings/variables/actions) so that packaging and signing resolve an identical policy. Signer identifiers are requisite only for the corresponding authenticated mode. Native credentials enter only the corresponding authenticated build step; its diagnostic output remains in the job log, outside the ordinary tooling-log artifact. `OUSIA_RELEASE_POLICY_TOKEN` shall be a fine-grained token scoped to Ousia with Administration read permission, employed exclusively to ascertain release immutability. Release mutations use the ordinary workflow token.

## Release Publication Transaction

Enable release immutability under **Settings → General → Releases** before publication; the setting affects subsequent releases. Restrict direct administrative publication and tag mutation, since workflow concurrency governs only Actions executions. A workflow or Ruleset definition in Git supplies no proof that its requisite server-side protections have been configured. Before formal publication, verify active Rulesets and check sources, Environment restrictions, secret custody, Actions permissions and security settings in GitHub.

A push to `main` modifying `CHANGELOG.md` triggers Release distribution. A version change alone does not. Manual dispatch from the default branch supports recovery and draft-only preparation (`publish: false`). Repository-wide concurrency serializes release executions across commits. Preflight requires concordance of the checked-out commit, declared version, release document and any extant tag. For an already published version, an automatic run verifies immutable release metadata, the tag and complete expected inventory before terminating without reconstruction or mutation, even after branch advancement; an incomplete or mutable release requires administrative investigation.

Native builds depend upon the prescribed security audit. The publication job requires the authenticated bundle and its verified attestations before draft creation or asset mutation. A draft bearing a foreign commit, divergent metadata or extraneous assets is inadmissible. Each expected filename must occur once, with uploaded state, length and digest concordant with the local candidate. Draft-only dispatch terminates upon successful reconciliation. Publication creates an absent tag at the verified commit without forcing a reference update, renews the draft and inventory checks and publishes by release identifier. Subsequent checks ascertain the immutable flag, resolved tag and complete remote inventory; GitHub issues the immutable release attestation upon publication.

An interrupted upload may leave a partial draft, which the same authenticated candidate may complete by uploading missing files. Conflicting expected assets require explicit `replace-draft` authorization before deletion and re-upload; unexpected assets require investigation. If the Actions artifact expires, reconstruct and authenticate the candidate through a fresh dispatch, obtaining replacement authorization where the draft inventory differs. The workflow admits no deletion, replacement or supplementation of published assets or tags.
