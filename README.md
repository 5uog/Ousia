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

## Development requirements

| Tool | Version |
| --- | --- |
| Node.js | 24.18.0 |
| npm | 11.17.0 |
| Rust | 1.92.0 |
| Electron | 44.9.1 |
| electron-builder | 27.0.0-alpha.15 |

`package.json` specifies the Node.js and npm versions; `.nvmrc` selects the Node.js version. The Rust toolchain is defined in `rust-toolchain.toml`. Electron and electron-builder are installed by `npm run deps:ci`.

| Build host | Architecture | Distribution |
| --- | --- | --- |
| Windows | x64 | NSIS EXE, MSI |
| macOS | x64 | DMG |
| macOS | arm64 | DMG |
| Linux | x64 | AppImage |
| Linux | arm64 | AppImage |

Build targets follow `process.platform` and `process.arch`. Each host requires a separate dependency tree and build directory.

## Windows

Install [Git for Windows](https://git-scm.com/download/win), [Node.js 24.18.0 (x64)](https://nodejs.org/dist/v24.18.0/) and [rustup](https://rustup.rs/). For Rust, install the MSVC C++ build tools and Windows SDK.

In PowerShell:

```powershell
npm install --global npm@11.17.0
rustup toolchain install 1.92.0-x86_64-pc-windows-msvc --profile minimal --component clippy --component rustfmt --component rust-analyzer
rustup default 1.92.0-x86_64-pc-windows-msvc
```

### Repository

From the desired parent directory (`REPOSITORY_URL` is the Git remote URL):

```powershell
git clone REPOSITORY_URL Ousia
Set-Location Ousia
```

## Linux (Ubuntu 24.04 LTS)

### WSL 2

On Windows, Linux AppImage builds can run under WSL 2. Install Ubuntu from an administrator PowerShell session:

```powershell
wsl --install -d Ubuntu-24.04
```

Restart Windows if prompted and complete the initial Ubuntu user setup. For an existing installation:

```powershell
wsl --list --verbose
```

If Ubuntu uses WSL 1, convert it to WSL 2:

```powershell
wsl --set-version Ubuntu-24.04 2
```

Launch Ubuntu:

```powershell
wsl -d Ubuntu-24.04
```

To select Ubuntu as the default WSL distribution:

```powershell
wsl --set-default Ubuntu-24.04
```

### System dependencies

In the Ubuntu terminal:

```bash
sudo apt update
sudo apt install -y \
  build-essential \
  git \
  curl \
  ca-certificates \
  pkg-config \
  libgtk-3-0t64 \
  libnss3 \
  libasound2t64 \
  libgbm1 \
  libnotify4 \
  libxss1 \
  libxtst6 \
  libfuse2t64 \
  xdg-utils \
  xvfb \
  xauth
```

### Repository

For WSL, clone the Windows repository into the Ubuntu filesystem. Example Windows checkout: `C:\Projects\Ousia`.

```bash
git clone --no-local /mnt/c/Projects/Ousia "$HOME/Ousia"
cd ~/Ousia
```

The local Windows repository becomes `origin`. Building in `~/Ousia` avoids I/O overhead on the mounted Windows filesystem.

For native Linux or a virtual machine, clone from the Git remote:

```bash
cd ~
git clone REPOSITORY_URL Ousia
cd ~/Ousia
```

Install the [Unix toolchains](#unix-toolchains) before running the development commands.

### WSL graphics and desktop integration

WSLg supports graphical application windows without a complete Linux desktop session. Taskbar and system tray behavior depends on the window manager and desktop environment. Use a full Linux desktop session to verify these features.

Inspect the display and OpenGL renderer:

```bash
printf 'DISPLAY=%s\nWAYLAND_DISPLAY=%s\n' "$DISPLAY" "$WAYLAND_DISPLAY"
sudo apt install -y mesa-utils
glxinfo -B
```

`llvmpipe` with `Accelerated: no` indicates software OpenGL rendering. WSL GPU acceleration requires a compatible Windows GPU driver. This test does not report Electron's GPU status.

Update WSL from PowerShell if required:

```powershell
wsl --update
```

## macOS

Install the Apple command-line developer tools in Terminal:

```bash
xcode-select --install
```

After installation, clone the repository:

```bash
cd ~
git clone REPOSITORY_URL Ousia
cd ~/Ousia
```

Install the [Unix toolchains](#unix-toolchains). Use native x64 Node.js on Intel Macs and native arm64 Node.js on Apple Silicon. Each architecture produces a separate DMG.

Without `CSC_LINK` or `CSC_NAME`, the build configuration selects ad hoc signing and disables notarization. Developer ID distribution requires signing credentials and notarization configuration.

## Unix toolchains

For Linux and macOS, install [nvm](https://github.com/nvm-sh/nvm) if absent. On macOS with zsh, create `~/.zshrc` if it does not exist.

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
export NVM_DIR="$HOME/.nvm"
source "$NVM_DIR/nvm.sh"
```

From the repository root:

```bash
nvm install
nvm use && npm install --global npm@11.17.0
```

If nvm reports a conflicting `prefix` or `globalconfig` in `~/.npmrc`, back up the configuration and remove the conflicting setting:

```bash
cp -p ~/.npmrc "$HOME/.npmrc.$(date +%Y%m%d%H%M%S).bak"
nvm use --delete-prefix v24.18.0 && npm install --global npm@11.17.0
```

For existing CLI packages in `~/.npm-global/bin`, retain that directory in `PATH` after the nvm directory:

```bash
export PATH="$PATH:$HOME/.npm-global/bin"
```

Install Rust and Cargo using rustup:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | \
  sh -s -- -y --default-toolchain 1.92.0 --profile minimal
source "$HOME/.cargo/env"
rustup component add --toolchain 1.92.0 clippy rustfmt rust-analyzer
```

## Repository synchronization

From the repository root on Windows, Linux or macOS:

```sh
git fetch origin
git pull --ff-only
```

## Development and build

Run from the repository root on the target host. Verify the toolchain:

```sh
node --version
npm --version
node -p "process.platform + ' ' + process.arch"
rustc --version
cargo --version
```

Install dependencies on the first checkout and after changes to the dependency manifest or lockfile:

```sh
npm run deps:ci
```

Quit Ousia before reinstalling dependencies. On Windows, an `EPERM` error during `npm ci` may indicate an executable under `node_modules` is still in use.

Launch the development application:

```sh
npm run dev
```

Quit Ousia, then build the distribution:

```sh
npm run build
```

The build verifies the packaging configuration, synchronizes SVG assets, type-checks and compiles the application, packages the distribution, and validates the resulting artifacts. It does not publish automatically.

### Runtime verification

Windows and macOS:

```sh
npm run test:compatibility -- --packaged
```

Linux:

```bash
xvfb-run -a npm run test:compatibility -- --packaged
```

Native compatibility checks compile the Rust executable for the selected host architecture and exercise the packaged runtime dependencies.

## Desktop integration

The appearance preference controls Windows taskbar membership, macOS Dock membership and Linux minimization behavior. Linux tray availability and minimization behavior depend on the desktop environment. Native closure and explicit Quit terminate the application.

## Distribution artifacts

Paths relative to the repository root (version `0.0.0`):

| Host | Artifact |
| --- | --- |
| Windows x64 | `dist/Ousia-0.0.0-Windows-x64.exe` |
| Windows x64 | `dist/Ousia-0.0.0-Windows-x64.msi` |
| macOS x64 | `dist/Ousia-0.0.0-macOS-x64.dmg` |
| macOS arm64 | `dist/Ousia-0.0.0-macOS-arm64.dmg` |
| Linux x64 | `dist/Ousia-0.0.0-Linux-x64.AppImage` |
| Linux arm64 | `dist/Ousia-0.0.0-Linux-arm64.AppImage` |

`build-artifacts/distribution.json` contains the version, platform, architecture, file sizes and SHA-256 digests of the installers, packaged executable and ASAR archive.

### Windows artifacts

```powershell
explorer.exe dist
Get-FileHash -Path dist/*.exe,dist/*.msi -Algorithm SHA256
Get-Content build-artifacts/distribution.json
```

### macOS artifacts

```bash
open dist
shasum -a 256 dist/*.dmg
cat build-artifacts/distribution.json
```

### Linux artifacts

```bash
ls -lh dist/*.AppImage
sha256sum dist/*.AppImage
cat build-artifacts/distribution.json
```

Run the x64 AppImage:

```bash
chmod +x dist/Ousia-0.0.0-Linux-x64.AppImage
./dist/Ousia-0.0.0-Linux-x64.AppImage
```

Under WSL, open the Linux output directory in Windows File Explorer:

```bash
explorer.exe dist
```

Windows UNC path (`<username>` is the Ubuntu account name):

```text
\\wsl.localhost\Ubuntu-24.04\home\<username>\Ousia\dist
```

Copy the Linux x64 installer to the Windows checkout (`C:\Projects\Ousia` in this example):

```bash
mkdir -p /mnt/c/Projects/Ousia/dist
cp -p dist/Ousia-0.0.0-Linux-x64.AppImage /mnt/c/Projects/Ousia/dist/
```

<!-- cspell:words WSLg rustup rustc rustfmt toolchain toolchains nvm nvmrc npmrc globalconfig clippy xauth xvfb FUSE libgtk libnss libasound libgbm libnotify libxss libxtst libfuse xdg llvmpipe glxinfo Wayland OpenGL zsh zshrc CSC_LINK CSC_NAME sha256sum shasum pkg xcode localhost ff -->
