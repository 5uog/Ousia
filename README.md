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

Ousia uses Electron for its desktop runtime, Node.js for repository tooling and Rust for the native engine and compatibility tests. The development environment follows the toolchain and dependency versions declared in the checked-out source.

| Configuration         | Requirements                                           |
| --------------------- | ------------------------------------------------------ |
| `.nvmrc`              | Node.js version                                        |
| `package.json`        | Node.js and npm versions in `engines`                  |
| `package-lock.json`   | Electron, electron-builder and JavaScript dependencies |
| `rust-toolchain.toml` | Rust release, profile and components                   |

The build target is determined by the platform and architecture of the active Node.js process. Each target uses its own native dependency tree and build directory.

| Build host | Architecture | Distribution     |
| ---------- | ------------ | ---------------- |
| Windows    | x64          | NSIS EXE and MSI |
| macOS      | x64          | DMG              |
| macOS      | arm64        | DMG              |
| Linux      | x64          | AppImage         |
| Linux      | arm64        | AppImage         |

## Windows

Install [Git for Windows](https://git-scm.com/download/win) and the x64 [Node.js distribution](https://nodejs.org/en/download) matching `.nvmrc`. Rust development on Windows uses the MSVC toolchain and requires the Visual Studio C++ build tools with a Windows SDK. Install [rustup](https://rustup.rs/) with the MSVC host toolchain.

### Repository

The checkout is placed under `C:\Projects\Ousia` in the following PowerShell example. Replace `REPOSITORY_URL` with the Git remote URL.

```powershell
New-Item -ItemType Directory -Force C:\Projects | Out-Null
Set-Location C:\Projects
git clone REPOSITORY_URL Ousia
Set-Location Ousia
```

Install the npm version specified in the manifest and provision the Rust toolchain selected by `rust-toolchain.toml`:

```powershell
$npmVersion = node -p "require('./package.json').engines.npm"
npm install --global "npm@$npmVersion"
rustup show
rustc --version
```

The Windows distribution build generates both installer formats in one invocation of `npm run build`.

## Linux (Ubuntu 24.04 LTS)

Ousia can be built on native Linux, in a virtual machine or under WSL 2. WSLg supplies the display server for interactive Electron sessions on Windows. A full Linux desktop session provides the window manager and notification area used for desktop integration testing.

### WSL 2

Install Ubuntu 24.04 from an administrator PowerShell session. Complete the initial account setup when Ubuntu starts and restart Windows if prompted.

```powershell
wsl --install -d Ubuntu-24.04
```

Inspect an existing distribution from PowerShell:

```powershell
wsl --list --verbose
```

If `Ubuntu-24.04` uses WSL 1, convert it to WSL 2:

```powershell
wsl --set-version Ubuntu-24.04 2
```

Open the Ubuntu shell:

```powershell
wsl -d Ubuntu-24.04
```

To select Ubuntu as the default WSL distribution, run `wsl --set-default Ubuntu-24.04` in PowerShell.

### System dependencies

Install the compiler toolchain and the shared libraries required by Electron on Ubuntu 24.04. The package set includes FUSE 2 compatibility for AppImage execution and Xvfb for tests that require a display server.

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

WSL mounts the Windows filesystem under `/mnt/`. The Linux checkout resides in the Ubuntu filesystem to reduce the overhead of file-intensive dependency installation and compilation. With the Windows checkout at `C:\Projects\Ousia`, clone directly from its mounted path:

```bash
git clone --no-local /mnt/c/Projects/Ousia "$HOME/Ousia"
cd ~/Ousia
```

The Windows checkout becomes the `origin` remote of the Linux repository. Fetch operations read committed changes directly from that path without traversing an external Git server.

On native Linux or in a virtual machine, clone from the shared Git remote:

```bash
cd ~
git clone REPOSITORY_URL Ousia
cd ~/Ousia
```

Complete the [Unix toolchain setup](#unix-toolchains) in the Linux checkout.

### WSL graphics and desktop integration

WSLg integrates Linux application windows with the Windows desktop. Linux taskbar membership and tray behavior depend on the display server and the available desktop services. Test these operations in a full Linux desktop session with a functioning notification area; an X11 session provides a suitable environment for testing minimization independently of Wayland's window management restrictions.

#### Graphics diagnostics

WSLg exposes the host GPU through `/dev/dxg`. Mesa uses the D3D12 driver for accelerated OpenGL rendering. Inspect the display environment and renderer from Ubuntu:

```bash
printf 'DISPLAY=%s\nWAYLAND_DISPLAY=%s\n' "$DISPLAY" "$WAYLAND_DISPLAY"
ls -l /dev/dxg
sudo apt install -y mesa-utils
glxinfo -B
```

The `OpenGL renderer string` identifies the Mesa rendering backend. `llvmpipe` accompanied by `Accelerated: no` denotes software rendering; a D3D12 renderer with acceleration enabled uses the host GPU. WSL GPU support requires a compatible Windows graphics driver; see the [WSLg graphics architecture](https://github.com/microsoft/wslg#opengl-accelerated-rendering-in-wslg).

Electron selects its Chromium graphics backend at runtime. To inspect the active Ousia process, first complete [dependency installation and development execution](#development-and-build), quit the application, and launch a diagnostic instance from the repository root with a loopback DevTools endpoint:

```bash
npm run build:preflight && ./node_modules/.bin/electron . --remote-debugging-address=127.0.0.1 --remote-debugging-port=9222
```

In a second Ubuntu terminal, retrieve the browser GPU information through the Chromium DevTools Protocol's [`SystemInfo.getInfo`](https://chromedevtools.github.io/devtools-protocol/tot/SystemInfo/#method-getInfo) method:

```bash
node --input-type=module <<'JS'
const response = await fetch("http://127.0.0.1:9222/json/version", {
  signal: AbortSignal.timeout(5000)
});
if (!response.ok) throw new Error(`HTTP ${response.status}`);
const { webSocketDebuggerUrl } = await response.json();
const socket = new WebSocket(webSocketDebuggerUrl);
const timeout = setTimeout(() => {
  console.error("GPU information request timed out");
  process.exit(1);
}, 10000);
socket.addEventListener("open", () => {
  socket.send(JSON.stringify({ id: 1, method: "SystemInfo.getInfo" }));
});
socket.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (message.id !== 1) return;
  clearTimeout(timeout);
  if (message.error) {
    console.error(message.error);
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify(message.result.gpu, null, 2));
  }
  socket.close();
});
socket.addEventListener("error", () => {
  clearTimeout(timeout);
  console.error("DevTools connection failed");
  process.exit(1);
});
JS
```

The `auxAttributes.glRenderer` field identifies the Chromium renderer. The `gpu_compositing` and `rasterization` fields under `featureStatus` report the availability of those operations; `disabled_software` denotes software fallback. SwiftShader and llvmpipe are software renderers. Close the diagnostic instance to terminate the DevTools endpoint.

For software rendering caused by an unavailable WSL GPU, update the Windows graphics driver and WSL. Close running WSL applications and containers before restarting the subsystem from PowerShell:

```powershell
wsl --update
wsl --shutdown
wsl -d Ubuntu-24.04
```

Repeat the Mesa and Chromium diagnostics to inspect the updated rendering configuration.

## macOS

The macOS build uses the native architecture of the Node.js installation. Intel and Apple Silicon distributions contain separate x64 and arm64 native binaries. Install the Apple command-line developer tools to provide the compiler and linker:

```bash
xcode-select --install
```

After the installation completes, clone the repository in Terminal:

```bash
cd ~
git clone REPOSITORY_URL Ousia
cd ~/Ousia
```

Complete the [Unix toolchain setup](#unix-toolchains). On Apple Silicon, select an arm64 Node.js installation to produce an Apple Silicon DMG. The active architecture can be inspected with `node -p process.arch`.

### Code signing and notarization

macOS builds support ad hoc signing for local use and Developer ID signing for distribution. Set the signing and notarization environment before running `npm run build`.

| Mode         | Environment                                                              |
| ------------ | ------------------------------------------------------------------------ |
| Ad hoc       | `CSC_LINK` and `CSC_NAME` unset; notarization disabled                   |
| Developer ID | `CSC_LINK` and `CSC_KEY_PASSWORD`, or `CSC_NAME` for a keychain identity |
| Notarization | Developer ID signing with Apple notarization credentials                 |

Configure the certificate and notarization credentials according to the [electron-builder signing guide](https://www.electron.build/docs/features/code-signing/) and [notarization guide](https://www.electron.build/docs/features/code-signing/notarization/).

## Unix toolchains

### Node.js and npm

Linux and macOS can use [nvm](https://github.com/nvm-sh/nvm) to install the Node.js release selected by `.nvmrc`. For a new nvm installation, clone its repository and check out the latest release tag using the [manual installation procedure](https://github.com/nvm-sh/nvm#manual-install):

```bash
export NVM_DIR="$HOME/.nvm"
git clone https://github.com/nvm-sh/nvm.git "$NVM_DIR" && (
  cd "$NVM_DIR" &&
  git checkout "$(git describe --abbrev=0 --tags --match "v[0-9]*" "$(git rev-list --tags --max-count=1)")"
)
```

Add the initialization below to `~/.bashrc` on Ubuntu or `~/.zshrc` on macOS when using zsh. Load the same initialization in the current terminal:

```bash
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
source "$NVM_DIR/nvm.sh"
```

From the repository root, install the Node.js release declared in `.nvmrc` and the npm release declared in `package.json`.

```bash
nvm install && nvm use && npm install --global "npm@$(node -p "require('./package.json').engines.npm")"
```

### npm configuration

User-level `prefix` and `globalconfig` settings can conflict with nvm. If nvm reports a conflict in `~/.npmrc`, preserve the file and remove the incompatible settings using nvm's prefix recovery option:

```bash
cp -p ~/.npmrc "$HOME/.npmrc.$(date +%Y%m%d%H%M%S).bak"
nvm use --delete-prefix "$(cat .nvmrc)" && npm install --global "npm@$(node -p "require('./package.json').engines.npm")"
hash -r
```

For an nvm-managed installation, the npm global prefix corresponds to the active Node.js installation directory. Compare the prefix with the directory containing the active Node.js `bin/` directory:

```bash
npm config get prefix
dirname "$(dirname "$(nvm which current)")"
```

If existing global CLI packages reside in a separate directory, such as `~/.npm-global/bin`, retain that directory after the active nvm installation in the shell's `PATH`.

```bash
export PATH="$PATH:$HOME/.npm-global/bin"
```

### Rust

Install [rustup](https://rustup.rs/) if it is absent. The `--default-toolchain none` option installs the manager without choosing a global Rust release. Within the repository, rustup uses the release, profile and components declared in `rust-toolchain.toml`.

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | \
  sh -s -- -y --default-toolchain none
source "$HOME/.cargo/env"
rustup show
rustc --version
cargo --version
```

The native compatibility build selects the Rust target corresponding to the host platform and Node.js architecture.

## Repository synchronization

From the repository root, fetch the configured remote and update the current branch:

```sh
git remote -v
git fetch origin
git pull --ff-only
```

To identify the source revision used for a distribution build, run `git rev-parse HEAD`.

## Development and build

Execute the repository commands from its root. Verify the active toolchain versions against the development requirements before installing dependencies:

```sh
node --version
npm --version
node -p "process.platform + ' ' + process.arch"
rustc --version
cargo --version
```

### Dependency installation

`deps:ci` verifies the active Node.js and npm versions and installs the locked dependencies using `npm ci --include=dev`. Run the command for a new checkout and after dependency manifest or lockfile changes.

```sh
npm run deps:ci
```

Dependency installation requires Ousia and executables under `node_modules/` to be stopped. On Windows, an `EPERM` error during removal of a dependency executable indicates an operating-system rejection of that operation. Release any open file handles, then rerun `npm run deps:ci`.

### Development execution

The development command validates the packaging configuration, synchronizes SVG assets and compiles the application into `build-artifacts/app/`. It launches Electron in the active graphical session and remains attached until the application exits. An application-requested development restart repeats the preparation sequence.

```sh
npm run dev
```

### Distribution build

The distribution command performs desktop preparation and TypeScript validation before invoking electron-builder for the host target. It replaces the previous installer files and unpacked application directory for that target. Quit Ousia before building.

```sh
npm run build
```

The packaging stage checks the existence and size of the installers, packaged executable and ASAR archive, then records their SHA-256 digests. Automatic publication is disabled.

### Runtime verification

The compatibility test compiles the Rust executable for the selected target, exercises SQLite persistence and verifies Parquet interchange between Rust and DuckDB. The `--packaged` option loads dependencies from the distribution's ASAR archive using the development Electron runtime.

On Windows and macOS, run the packaged compatibility test from the repository root:

```sh
npm run test:compatibility -- --packaged
```

On Linux, the test can run with a virtual display supplied by Xvfb:

```bash
xvfb-run -a npm run test:compatibility -- --packaged
```

## Desktop integration

Ousia exposes a tray icon for restoring its window. Native window closure and the Quit commands terminate the application. On Windows, the appearance preference controls taskbar membership; on macOS, it controls Dock visibility and the tray icon resides in the menu bar. With the preference disabled, a minimization event hides the window for restoration through the tray. Linux support for this behavior depends on minimization events and tray services provided by the desktop session. Packaged Linux launcher association uses the desktop identity declared in `package.json`.

## Distribution artifacts

The build writes installers to `dist/`. Each filename includes the product version from `package.json` and the target operating system and architecture. In the paths below, `<version>` denotes that manifest version.

| Host        | Distribution file                           |
| ----------- | ------------------------------------------- |
| Windows x64 | `dist/Ousia-<version>-Windows-x64.exe`      |
| Windows x64 | `dist/Ousia-<version>-Windows-x64.msi`      |
| macOS x64   | `dist/Ousia-<version>-macOS-x64.dmg`        |
| macOS arm64 | `dist/Ousia-<version>-macOS-arm64.dmg`      |
| Linux x64   | `dist/Ousia-<version>-Linux-x64.AppImage`   |
| Linux arm64 | `dist/Ousia-<version>-Linux-arm64.AppImage` |

`build-artifacts/distribution.json` identifies the build through its `version`, `platform` and `arch` fields. The `files` array records the relative path (`file`), byte count (`size`) and SHA-256 digest (`sha256`) of each installer, the packaged executable and the ASAR archive.

### Windows artifacts

The NSIS executable and MSI package are alternative installation formats. The unpacked application resides in `dist/win-unpacked/`. Open the output directory in File Explorer and inspect the installer digests from PowerShell:

```powershell
explorer.exe dist
Get-FileHash -Path dist/*.exe,dist/*.msi -Algorithm SHA256
Get-Content build-artifacts/distribution.json
```

### macOS artifacts

The DMG contains the application bundle for the selected architecture. The unpacked bundle resides at `dist/mac/Ousia.app` on Intel or `dist/mac-arm64/Ousia.app` on Apple Silicon. Open the output directory in Finder and inspect the disk image digests:

```bash
open dist
shasum -a 256 dist/*.dmg
cat build-artifacts/distribution.json
```

### Linux artifacts

The AppImage contains the packaged application and its bundled dependencies. The unpacked application resides in `dist/linux-unpacked/` on x64 or `dist/linux-arm64-unpacked/` on arm64. Inspect the artifacts and their checksums:

```bash
ls -lh dist/*.AppImage
sha256sum dist/*.AppImage
cat build-artifacts/distribution.json
```

Select the AppImage corresponding to the active checkout version and architecture to run the distribution:

```bash
version=$(node -p "require('./package.json').version")
arch=$(node -p process.arch)
artifact="dist/Ousia-$version-Linux-$arch.AppImage"
chmod +x "$artifact"
"./$artifact"
```

#### WSL artifact retrieval

For a checkout at `~/Ousia`, the Linux distribution is available in `~/Ousia/dist/`. Open this directory in Windows File Explorer from the Ubuntu repository root:

```bash
explorer.exe dist
```

The corresponding Windows UNC path uses the Ubuntu account name in place of `<username>`:

```text
\\wsl.localhost\Ubuntu-24.04\home\<username>\Ousia\dist
```

To collect the AppImage alongside the Windows installers, copy the distribution into the Windows checkout's output directory. The following commands use the mounted Windows checkout at `/mnt/c/Projects/Ousia`:

```bash
version=$(node -p "require('./package.json').version")
arch=$(node -p process.arch)
mkdir -p /mnt/c/Projects/Ousia/dist
cp -p "dist/Ousia-$version-Linux-$arch.AppImage" /mnt/c/Projects/Ousia/dist/
```

<!-- cspell:words WSLg rustup rustc rustfmt toolchain toolchains nvm nvmrc npmrc globalconfig clippy xauth xvfb FUSE libgtk libnss libasound libgbm libnotify libxss libxtst libfuse xdg llvmpipe glxinfo Wayland OpenGL zsh zshrc CSC_LINK CSC_NAME sha256sum shasum pkg xcode localhost ff D3D SwiftShader DevTools compositing rasterization dxg dirname rev-list bashrc keychain -->
