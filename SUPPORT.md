# Support Policy

## Scope of Technical Support

The maintainer directs technical support principally to the current published release, whether a stable version or a release candidate, and the current development revision. Where a defect is peculiar to a superseded version, the maintainer may still examine the report; continued maintenance of that version remains at the maintainer's discretion.

The distribution platforms within the remit of technical support are as follows:

| Operating system | Architecture | Distribution format |
| ---------------- | ------------ | ------------------- |
| Windows          | x64          | EXE (NSIS), MSI     |
| macOS            | x64, arm64   | PKG                 |
| Linux            | x64, arm64   | AppImage            |

The [published releases](https://github.com/5uog/Ousia/releases) establish which distributions have actually been made available. Their corresponding release documents are indexed in the [release history](CHANGELOG.md). Compatibility with a particular operating system revision or Linux distribution remains a matter for empirical determination. Reports concerning independently compiled executables or other runtime environments may likewise be considered in light of the circumstances of their compilation and execution.

## Reporting of Defects

The [GitHub issue tracker](https://github.com/5uog/Ousia/issues) is the public channel for reports of defects arising in the installation or operation of Ousia, including failures of its update mechanism and discrepancies in its numerical calculations. The [issue form chooser](https://github.com/5uog/Ousia/issues/new/choose) provides distinct forms for functional defects, installation and startup failures, update failures, numerical discrepancies and localization defects. Further evidence concerning a previously reported defect may be appended to the extant issue.

Any defect suspected of having security implications falls within the purview of the [Security Policy](SECURITY.md), under which the initial report is made in confidence. The public issue tracker is unsuitable for the disclosure of vulnerability particulars.

## Particulars of Defect Reports

Each report should identify the complete product version and the operating system revision under which the defect arose, together with the host architecture and, where different, the architecture of the affected executable. Where the executable was compiled from source, its provenance should be established by reference to the source revision, with an account of the build procedure and any local alterations. Where any of these particulars cannot be ascertained, the report should state the omission.

### Installation and Startup

A report concerning a failure of installation or startup should identify the distribution by its exact filename and the source from which it was acquired. The account should establish whether an initial installation or an upgrade was attempted and at what stage the installation or subsequent launch failed. Any installer output or startup diagnostic bearing upon the cause of the failure should accompany that account.

### Application Updates

An update failure should be reported with reference to the installed version and the version sought, identifying the distribution format and the selected update channel. The report should establish whether the operation was initiated manually or automatically; the relevant update settings supply the context in which that operation was undertaken. The failed operation should be identified within the update procedure, from release discovery through installation. Any error output bearing upon that operation should accompany the report. Where the update has affected the existing installation, the outcome of any subsequent attempt to launch Ousia is pertinent to the investigation.

### Functional Defects

The account of a functional defect should set forth the antecedent application state and the sequence of operations by which the anomalous behavior was elicited. A description of the expected behavior should identify the grounds upon which that expectation rests wherever they are material to the defect. The observed departure from the expected behavior should be recorded together with the settings upon which reproduction depends. An intermittent defect warrants an account of the circumstances under which it recurs.

### Numerical Discrepancies

The investigation of a numerical discrepancy requires identification of the calculation in question and a reproducible specification of its inputs, with the applicable units and assumptions. The report should give the result obtained from Ousia at the available precision. Where an independent calculation has been undertaken, the derivation of its result should accompany the comparison so that the alleged discrepancy can be examined on its mathematical merits. Intermediate values, insofar as they are available, may establish the first stage at which the results diverge. The absence of an independently established expected value does not preclude the reporting of a suspected computational defect.

## Diagnostic Evidence

The command **Copy build information**, available under **Settings → Debug → Build and Diagnostic Information**, places the available build and runtime metadata on the system clipboard. The copied text may be incorporated into a defect report as evidence of the executable's identity. If the application cannot be launched, the distribution filename and version, together with the known execution environment, furnish the alternative particulars described above.

The **Export logs** command in the **Logs** page opens a save dialog through which the retained application logs may be written to a local JSON file. The export represents the log snapshot taken upon invocation of the command and encompasses entries excluded from the current view by search or severity filters. Consequently, the entire exported file warrants scrutiny before any portion thereof is made public. Both diagnostic operations take place locally; submission of the resulting material remains a separate act by the reporter.

## Confidentiality of Public Submissions

The reporter must exclude confidential information from every public issue and its attachments. The prohibition extends in particular to the following material:

- Personal financial records, including asset balances, holdings and transaction histories.
- Account identifiers and information capable of identifying an individual or household.
- API keys, authentication tokens, passwords and other credentials.
- Unredacted databases, backups or diagnostic material containing confidential information.

The same precaution applies to screenshots and identifying local paths. Where reproduction depends upon private financial records, synthetic data preserving the conditions material to the defect should be substituted for those records. A log excerpt or export may be submitted only after its contents have been examined and confidential particulars expunged.

## Extent of Support

The extent of an investigation depends upon the evidence furnished and the resources available to the maintainer. This policy entails no undertaking as to the time within which a report will receive a response or a correction will be issued. Entitlements and obligations subsisting independently under applicable law or binding agreement remain unaffected.
