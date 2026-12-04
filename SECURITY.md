# Security Policy

## Scope and supported versions

Ousia is in pre-1.0 development. Vulnerability assessment concentrates on the current published release (including the current release candidate, where applicable) and the current development revision. Reports concerning earlier revisions are welcome when the affected version can be identified. Separate maintenance branches and fixed remediation deadlines are not guaranteed.

Report suspected vulnerabilities in the application, its desktop and native components, its dependencies, local data handling or distribution mechanisms. Report ordinary defects through the normal issue tracker when they have no security implications.

## Private vulnerability reporting

Submit security reports through the repository's GitHub **Security and quality** (or **Security**) tab using **Report a vulnerability**. See [GitHub's private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).

If private vulnerability reporting is unavailable, open a public issue requesting a private contact channel from the maintainer. Keep that issue free of vulnerability details, exploit material and confidential information. Transmit the substantive report only after a private channel has been established.

## Diagnostic information

Open **Application Settings → Debug** in Ousia and select **Copy build information**. Review the clipboard contents and paste them into the private report. The diagnostic register identifies the application version, compilation timestamp, Git revision and working-tree state where known. It also identifies the operating system and architecture, the packaged state, runtime component versions and the native worker digest where available. Individual unavailable fields are omitted. If the application cannot start, provide the version and distribution filename manually, together with any known source revision.

Include the following information in the report:

- A concise description of the affected component and the suspected security boundary violation.
- The copied build information, with any locally modified source or dependencies identified separately.
- The installation format or source-build procedure, if known.
- Minimal reproducible steps, the necessary preconditions and the expected and observed behaviour.
- The plausible security impact, including affected data or privileges and any known limitations.
- Relevant, redacted log entries from the Logs page, and a minimal synthetic reproduction or proof of concept where appropriate.

Use test data and systems you are authorised to examine. Do not include passwords, API keys, authentication tokens, personal financial records, database files, machine identifiers or unredacted local paths. Review log exports and attachments before transmission. The diagnostic copy operation is local and does not submit a report automatically.

## Coordinated disclosure

The maintainer assesses the report, reproduces the issue where possible, and coordinates remediation and disclosure through the private channel. Further evidence may be requested when the affected revision or prerequisites remain uncertain. Avoid public disclosure of unresolved vulnerability details while a remediation and disclosure arrangement is being established. A public advisory or release notice may identify affected versions, the remediation and any necessary mitigation when disclosure is appropriate.
