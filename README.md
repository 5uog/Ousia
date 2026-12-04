# Ousia

A local desktop application for personal asset simulation.

## Tooling language

Repository commands default to English. Pass `--lang ja` or `--lang en` after npm's argument separator to select the language of Ousia's own diagnostics, help and export metadata. For example:

```powershell
npm run dev -- --lang ja
npm run export:repository -- --overwrite --lang en
npm run lint:js -- --lang ja
```

`OUSIA_TOOLING_LANGUAGE` sets the inherited language for a shell session; an explicit option takes precedence. `--language` and `--locale` remain aliases. A literal `--` within the command arguments terminates language-option parsing. Dependencies, npm, Vite, Rust, Electron and operating-system diagnostics retain their native output. Repository exports preserve source contents and machine-readable file markers verbatim. The desktop interface retains its own persisted language preference.

## Desktop development and distribution

Install the pinned Node.js, npm and Rust toolchains on the target operating system, then run:

```sh
npm run deps:ci
npm run dev
npm run build
npm run test:compatibility -- --packaged
```

| Host architecture | Distribution |
| --- | --- |
| Windows x64 | NSIS EXE and MSI |
| macOS x64 | Intel DMG |
| macOS arm64 | Apple Silicon DMG |
| Linux x64 or arm64 | AppImage |

The build selects the host architecture and does not publish automatically. Build each macOS architecture on its corresponding host; a universal bundle requires additional validation of the architecture-specific DuckDB dependencies. The distribution report records the installer files, native executable and ASAR archive with their sizes and SHA-256 digests. Rust compatibility checks compile the matching native target.

Without `CSC_LINK` or `CSC_NAME`, macOS packaging uses an ad hoc signature and skips notarization. A Developer ID distribution requires valid signing credentials and the applicable notarization configuration. Linux tray availability depends on the desktop environment. Linux can hide a minimized window in a supported tray; the desktop environment controls taskbar membership while the window is visible.

The appearance preference controls Windows taskbar membership or macOS Dock membership. The same stored preference controls whether Linux retains a minimized window in the taskbar. Native closure and explicit Quit terminate the application on every supported platform.
