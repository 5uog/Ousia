# Security Policy

## Scope of Vulnerability Assessment

A vulnerability within the purview of this policy is a defect in Ousia or a constituent dependency liable to compromise the confidentiality or integrity of protected data, the enforcement of an execution or privilege boundary, the authenticity of a distribution artifact, or the availability of the application under security-relevant conditions. The assessment of such defects is directed principally towards the current published release and the current development revision. Reports pertaining to superseded versions may also be examined where the affected revision is ascertainable.

Defects having no apparent security implications fall within the ordinary reporting procedure prescribed by the [Support Policy](SUPPORT.md). Where the security implications of a defect remain uncertain, its particulars should initially be communicated in confidence.

## Confidential Notification

The designated channel for vulnerability reports is the repository's private vulnerability reporting facility, accessible through **Report a vulnerability** in the GitHub Security tab where that facility is enabled. The [GitHub instructions for private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) describe the submission procedure.

Should the private reporting facility be unavailable, a [public issue](https://github.com/5uog/Ousia/issues) may be opened solely for the purpose of establishing a private channel of correspondence with the maintainer. The request must be devoid of particulars capable of disclosing the vulnerability; the substantive report belongs in the ensuing private correspondence.

## Evidentiary Particulars

The technical account of a suspected vulnerability should enable the maintainer to ascertain the affected component and the conditions under which its security boundary may be transgressed. The report should describe the security property at issue and the observed behavior giving rise to the suspicion, with an account of the access or privileges requisite for reproduction. Where the defect is reproducible, the sequence of operations and any minimal proof of concept should be furnished through the private channel. The account of its consequences should distinguish observed effects from those inferred to be possible, specifying any known preconditions or limitations upon their occurrence.

The identity of the affected executable is material to the assessment, especially where the defect may originate in a dependency or a discrepancy between source and distributed code. The following particulars assist in establishing that identity and the relevant execution conditions:

- Build information and any modifications to the distributed or source-built application.
- Installation method or source build procedure, insofar as it is known.
- Configuration pertinent to the vulnerability and relevant diagnostic evidence.

The build information obtainable through **Settings → Debug → Build and Diagnostic Information → Copy build information** identifies the product version and execution environment, including the packaging status. Where ascertainable, the compilation metadata records the Git revision, source-tree status and compilation time. The record also identifies the versions of the runtime components and the IPC and native worker protocols. The native worker's SHA-256 digest is included where obtainable; unavailable fields are omitted. If Ousia cannot start, the affected version and distribution filename, supplemented by the source revision where known, afford an alternative means of identification.

## Confidentiality of Diagnostic Material

The build information is copied to the local clipboard. The log export facility described in the [Support Policy](SUPPORT.md#diagnostic-evidence) likewise produces a local artifact; neither operation effects transmission to the maintainer. The reporter should confine the submitted diagnostic evidence to material pertinent to the investigation. Credentials, private financial records and identifying local paths should be expunged from logs, attachments and reproductions before submission, including submission through a private channel.

## Remediation and Disclosure

The maintainer coordinates vulnerability assessment and any ensuing remediation through private correspondence. The timing of public disclosure is considered in light of the risk of exploitation pending the availability of a correction or mitigation. Where a public advisory is issued, it may identify the affected versions and describe the corrective measures or available mitigation. No determinate interval for assessment, remediation or publication is prescribed by this policy.

## Technical Security References

The [Threat Model](docs/security/threat-model.md) delineates the execution and data boundaries. The [Update Authentication](docs/security/update-authentication.md) specification defines the conditions upon which an acquired artifact is admitted to installation. The [Key Management](docs/security/key-management.md) provisions govern the custody and replacement of the signing authority.

The [Repository and Release Protection](docs/security/repository-protection.md) contract prescribes administrative protection and workflow authorization. The Security audit workflow runs on pull requests, default-branch pushes, formal release requests and its schedule. It examines npm and Rust vulnerabilities, workflow security and the fetched Git history. CodeQL examines Actions, JavaScript, TypeScript and Rust. Dependency review examines changes introduced through pull requests. A finding or a successful audit is subject to the coverage of the respective analysis.

Scam Guard refers suspicious public issue content to the proprietor for examination. Its classification carries no determination of misconduct and effects no automatic deletion or sanction.
