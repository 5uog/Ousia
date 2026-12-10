# Ousia Privacy and Data Handling Policy

## Local Processing

Calculations proceed upon the user's device through local communication with the native calculation worker. No proprietor-operated account is requisite. The current implementation furnishes neither market-data provider integration nor a credential-registration facility. Persistent application state remains under the custody of Electron Main; its database and associated file store lack application-level encryption.

## Repositories of User Data

Ousia appends `Ousia` to Electron's resolved `appData` path. Subject to OS-specific configuration, the customary application data directory is as follows:

| Operating system | Directory                                               |
| ---------------- | ------------------------------------------------------- |
| Windows          | `%APPDATA%\Ousia`                                       |
| macOS            | `~/Library/Application Support/Ousia`                   |
| Linux            | `$XDG_CONFIG_HOME/Ousia`, or `~/.config/Ousia` if unset |

The following repositories retain data pursuant to their respective storage contracts:

| Repository                                | Particulars retained                                                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ousia.sqlite` and SQLite auxiliary files | Settings with modification times; calculation manifests, job states and artifact references; file catalog with provenance, length and SHA-256 digest. The write-ahead log may contain application data. |
| `files/objects/`                          | Managed calculation artifacts and processed appearance images.                                                                                                                                          |
| `files/.staging/`                         | Provisional managed writes.                                                                                                                                                                             |
| `updates/cache/`                          | Version-specific downloaded release assets and authentication documents.                                                                                                                                |
| `updates/update-*`                        | Staged installers; the database retains update reservations or installation-attempt records.                                                                                                            |
| `backups/`                                | Optional pre-update database and cataloged-object snapshots, accompanied by an integrity manifest.                                                                                                      |

Calculation manifests include the inputs furnished to the selected operation, including monetary values where applicable; completed jobs retain their manifests and results in JSON artifacts. Deletion of an inactive job removes its database record and schedules its managed artifacts for deletion. Relocation of the file repository entails verified copying into a newly created `Ousia-files-` directory under the selected parent, followed by substitution of the active root reference. The antecedent repository subsists.

Search-history retention is disabled by default; disabling it after activation expunges the saved history. Appearance settings and local image assets persist under their respective storage contracts. Theme transfer imports local JSON and exports user-designated JSON files that may incorporate encoded background images. Unreferenced managed appearance assets are scheduled for deletion; independently exported or relocated copies remain outside that operation. The settings database also retains window geometry, desktop integration and update preferences.

Login-startup registration is effected through the native login-item facility on Windows or macOS. On Linux, the per-user XDG `autostart` directory may contain `io.ousia.desktop.desktop`, recording the executable path and enabled state; a disabled entry may subsist after deactivation.

## External Communications

Supported packaged executions query `https://api.github.com/repos/5uog/Ousia/releases` upon manual update inquiry or in accordance with automatic update settings. Enabling automatic installation may occasion an inquiry in the absence of a candidate; periodic automatic checking is disabled by default. Discovery of an eligible release ordinarily initiates acquisition even with automatic installation disabled. Cancellation may suppress reacquisition of that candidate.

GitHub receives the network particulars incident to these requests, including the connecting IP address. The requests convey no calculation records, assent records or application API credentials. Ousia implements no telemetry collector, usage-reporting endpoint or automatic diagnostic submission facility. Opening the release page delegates navigation to the external browser; that browser's activity and independent OS services lie outside Ousia's communication contract.

Provisional acquisition files are removed upon handled failure; retained downloads are subject to version-based pruning. Failed installation attempts may leave staged bytes and their recorded version and filenames. On macOS and Linux, installation may additionally create directories adjacent to the installed application, where the preceding executable or bundle can remain after replacement.

## Recordation of Contractual Assent

Local assent is correlated with the agreement revision and SHA-256 digests of both language editions. The record establishes the agreement accepted by the application; it affords no authentication of the operator's civil identity.

| Acceptance path           | Record                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows NSIS or MSI       | `HKCU\Software\io.ousia.desktop\Licensing`, value `AcceptedAgreement` in the 64-bit registry view: revision, both digests and selected language.    |
| Linux AppImage            | `license-receipt.txt` in the application data directory: revision, both digests and selected language; restrictive file-creation mask.              |
| macOS PKG                 | Agreement presented by the installer; application assent is established through the in-application record, without reading an OS installer receipt. |
| In-application acceptance | SQLite setting recording revision, both digests, selected language, UTC acceptance timestamp and application version.                               |

A matching Windows or Linux installer receipt can satisfy the application's assent requirement without a supplementary database record. Assent records remain local during update acquisition.

## Diagnostic Retention and Disclosure

The in-memory event stream retains up to 500 entries; aggregate entries may preserve diagnostic particulars originating in exceptions or native-worker and update failures. The terminal may receive diagnostic output. No general persistent log archive is maintained by that stream. An installation-attempt record can occasion post-restart diagnostics, and Chromium may retain HTTP and code caches. Copying build information writes to the clipboard; exporting logs writes a user-designated local file. Subsequent voluntary disclosure through GitHub falls under its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## Erasure and Subsisting Copies

Local-data reset requires confirmation and remains unavailable during active calculation jobs. Upon commitment, the application deletes job records and settings, temporarily retaining the file-root reference. It schedules registered and pending file objects for deletion and records a pending reset; recovery upon restart completes managed deletion and restores the default repository. Enabled login registration is disabled before commitment where native registration is available. Reset expunges in-application assent; a subsisting installer receipt may establish assent anew.

The following remain outside the reset's comprehensive deletion contract:

- Antecedent relocated repositories, backups and independently retained originals.
- Exported themes and diagnostic files.
- Installer receipts outside the database.
- Download caches and staged update artifacts subject to separate cleanup.

The cache-clearing operation clears Chromium HTTP and code caches. Neither operation constitutes secure physical erasure. Uninstalling the executable entails no general erasure of user data: the MSI receipt component is permanent, NSIS implements no corresponding registry-receipt deletion, the macOS package furnishes no application-specific uninstall script, and removal of an AppImage leaves its separate data directory intact. Other OS-managed installation records remain subject to the actual removal procedure.
