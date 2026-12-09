# Security Policy

## Scope and supported versions

Ousia is in pre-1.0 development. Vulnerability assessment concentrates on the current published release and the current development revision. Reports concerning earlier revisions are welcome when the affected version can be identified.

This policy covers vulnerabilities in Ousia and its dependencies, including the handling of local data and the integrity of distribution artifacts. Ordinary defects without security implications are handled through the issue tracker.

## Vulnerability reporting

Security reports may be submitted privately through **Report a vulnerability** in the repository's GitHub Security tab. The [GitHub private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) describe the submission procedure.

If private reporting is unavailable, a public issue may be used to request a private contact channel from the maintainer. Vulnerability details belong in the subsequent private correspondence.

## Diagnostic information

The build information available under **Settings → Debug → Build and Diagnostic Information → Copy build information** assists the maintainer in identifying the affected executable and its runtime dependencies. The diagnostic register contains the application version, compilation time, available Git revision and working tree status, operating system, architecture, packaging status, runtime component versions, native worker digest and protocol versions. Fields that cannot be obtained are omitted from the display and clipboard output.

If Ousia cannot start, the application version and distribution filename, together with the source revision if known, provide an alternative basis for identification.

The following information assists reproduction and remediation:

- A description of the vulnerability and the affected component.
- The copied build information and details of any local modifications.
- The installation method or source build procedure, if known.
- Reproduction steps, relevant preconditions and the expected and observed behavior.
- The security impact and any known limitations on its occurrence.
- Relevant log entries and a minimal reproduction or proof of concept, where available.

Logs and attachments should be free of confidential information, including credentials, personal financial records and identifying local paths. The build information is copied locally; the application does not transmit a report.

## Disclosure

The maintainer coordinates vulnerability assessment, remediation and disclosure through private correspondence. Any public advisory may identify the affected versions and describe the correction or available mitigation.
