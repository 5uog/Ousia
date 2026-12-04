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
