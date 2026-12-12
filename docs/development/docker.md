# Docker development and distribution builds

## Execution prerequisites

Docker Engine with BuildKit and Compose v2, or Docker Desktop in Linux-container mode, supplies the containerized toolchain. Execute host commands from the root of an ordinary Git checkout; a linked worktree with a `.git` file lies outside the build contract. Host Git remains requisite for committing the distribution source.

| Service       | Platform                | Function                                            |
| ------------- | ----------------------- | --------------------------------------------------- |
| `development` | Linux host architecture | Editing, dependency installation and quality gates. |
| `linux-x64`   | `linux/amd64`           | Formal x64 AppImage build.                          |
| `linux-arm64` | `linux/arm64`           | Formal arm64 AppImage build.                        |

Use architecture-matched hosts for native compatibility verification. Docker Desktop executes through a Linux virtual machine; emulation affords no proof of native compatibility. The distribution target is resolved from the executing Node.js platform and architecture. Windows MSVC/NSIS/MSI and macOS PKG builds consequently retain their native execution paths.

## Host preparation

The development service mounts the checkout at `/workspace`; `.dockerignore` restricts image construction only. Exclude credentials, private keys and personal financial records from the entire checkout, including ignored files. The distribution service mounts `.git` read-only at `/source`; ascertain the suitability of its history and configuration. Neither Compose definition mounts the host home directory or Docker socket.

Verify the host toolchain:

```sh
docker version
docker compose version
docker buildx version
docker info --format '{{.OSType}}/{{.Architecture}}'
```

On Linux, export the numeric identity of the non-root checkout owner before invoking Compose or VS Code:

```sh
export OUSIA_DOCKER_UID="$(id -u)"
export OUSIA_DOCKER_GID="$(id -g)"
```

Docker Desktop defaults to UID and GID 1000. Where explicit PowerShell configuration is requisite:

```powershell
$env:OUSIA_DOCKER_UID = '1000'
$env:OUSIA_DOCKER_GID = '1000'
```

Image ownership must accord with writable mounts; rebuild locally for a discrepant identity. Compose confines Git's ownership exception to the development process environment or the build container's private Git configuration as appropriate; host Git configuration remains unaffected. Entrust these exceptions only to a trusted checkout.

Select `OUSIA_DOCKER_CACHE_SCOPE` through the launching environment or a non-secret local `.env` (default `local`). Development and build project names are distinct; their scoped names determine the Compose volume identities. Give concurrent checkouts distinct lowercase `OUSIA_DOCKER_PROJECT` prefixes. Override `COMPOSE_PROJECT_NAME` or `--project-name` only where the resulting identity remains unique to checkout, service group and scope.

## Development

From the host:

```sh
docker compose build development
docker compose up -d development
docker compose exec development bash tooling/automation/docker/scripts/dependencies.sh
docker compose exec development bash
```

Where startup fails, inspect the stopped service with `docker compose ps -a` and `docker compose logs --no-color development` before recreation. Within the development shell, the following commands retain their ordinary contracts:

```sh
npm run format:check
npm run lint
npm run typecheck
npm run verify
npm run check
xvfb-run -a npm run test:compatibility
```

For the complete container-specific sequence, including distribution regression tests, dynamic-library verification and licence checks, invoke from the host:

```sh
docker compose exec development bash tooling/automation/docker/scripts/check.sh
```

Preserve the pseudo-terminal for interactive ANSI rendering; use `-T` for unattended execution or redirection. Explicit non-interactive color selection is available through `docker compose exec -T -e FORCE_COLOR=1 development bash tooling/automation/docker/scripts/check.sh`. Upon nonzero termination, examine the reported diagnostic before repeating the operation. Stop the service with `docker compose down`.

### Cache identity and invalidation

Named volumes segregate dependency downloads, installed dependencies and compilation products from the corresponding host directories. The shared download cache records the scope's architecture, toolchain, system package inventory and numeric owner. Startup rejects populated managed directories lacking the requisite record or bearing a discrepant identity; provisional provisioning caches cannot establish managed-volume contents in advance of that record.

Rebuild after amendment of `.nvmrc`, package toolchain declarations, `rust-toolchain.toml` or the image definition; reinstall dependencies after either lockfile changes. Stop the prevailing scope before choosing another and preserve its volumes as a unit. In a disposable scope, `docker compose down --volumes` expunges its cached dependencies and generated files; host logs subsist. Concurrent installation into a shared development volume is prohibited. Legacy project volumes remain under their original labels; stop the old service before migration and recover required outputs before removal.

### Desktop constraints and diagnostics

`OUSIA_DOCKER_HEADLESS` enables `--no-sandbox` for Electron compatibility tests and the development launcher within the designated Linux container. The container executes non-root with capabilities dropped and privilege escalation disallowed, which precludes the set-user-ID sandbox helper. When no display is assigned, `npm run dev` uses an automatically allocated Xvfb display. The container launcher is intended for development diagnostics; it does not provide native Chromium sandbox verification. Interactive desktop operation and native sandbox verification require the host `npm run dev` environment; graphical forwarding is not configured. The host launcher and distributed application retain their native sandbox configuration.

Development diagnostics reside in `/workspace/logs/`, exposed through the checkout bind mount as host `logs/`. Project messages express checkout-local paths relative to its root with forward slashes; external absolute paths retain their location. Terminal rendering may elide recognizable checkout prefixes from external-tool output without altering captured report data. In a VS Code terminal rooted at the checkout, Control-click opens a shared path. Container-only volume files require container access or an explicit copy. PowerShell enumeration is available through `Get-ChildItem .\logs -Recurse -File`.

For a legacy service with a separate log volume, create host `logs/` (`mkdir -p logs`, or `New-Item -ItemType Directory -Force .\logs` in PowerShell), then recover its contents before recreation:

```sh
docker compose cp development:/workspace/logs/. ./logs/
docker compose up -d --force-recreate development
```

Verify recovered files before removing the obsolete volume. Logs remain excluded from Git and the build context.

## VS Code Dev Container

Install Dev Containers, configure host identity and scope, open the checkout and invoke **Dev Containers: Reopen in Container**. The Dev Container reuses `docker-compose.yml`, which includes `tooling/automation/docker/config/compose/development.yml`, together with `.vscode/` settings; the creation hook performs locked installation, and the start hook verifies toolchain and cache identity. Await successful installation before validation. After toolchain changes, select a compatible scope and invoke **Dev Containers: Rebuild Container**; for lockfile changes alone, rerun `bash tooling/automation/docker/scripts/dependencies.sh` in the integrated terminal.

VS Code may inject Git credentials or forward SSH agents independently of Compose. Consult its [credential-forwarding contract](https://code.visualstudio.com/remote/advancedcontainers/sharing-git-credentials) and employ a session devoid of such access wherever isolation is requisite.

## Linux distribution

Commit the intended revision before invocation. The startup script must agree with the corresponding committed file; the service clones the committed source from the read-only Git mount into its private workspace. Uncommitted changes are excluded. The image must satisfy the committed toolchain declarations. Formal packaging invokes the quality gates, `npm run build`, packaged compatibility and release-target collection under `OUSIA_NATIVE_RELEASE=true`.

For an x64 host:

```sh
mkdir -p build-artifacts/docker/linux-x64
docker compose -f tooling/automation/docker/config/compose/build.yml build linux-x64
docker compose -f tooling/automation/docker/config/compose/build.yml run --rm --pull never linux-x64
```

For an arm64 host:

```sh
mkdir -p build-artifacts/docker/linux-arm64
docker compose -f tooling/automation/docker/config/compose/build.yml build linux-arm64
docker compose -f tooling/automation/docker/config/compose/build.yml run --rm --pull never linux-arm64
```

Under PowerShell, substitute `New-Item -ItemType Directory -Force build-artifacts/docker/linux-x64` for `mkdir -p`, selecting the actual target. The output directory must pre-exist with write access for the image user. Each invocation creates a distinct `run-*` directory beneath the target:

| Relative location                   | Material                                                    |
| ----------------------------------- | ----------------------------------------------------------- |
| `logs/`                             | Tooling diagnostics.                                        |
| `dist/`                             | Installers and unpacked application.                        |
| `build-artifacts/distribution.json` | Distribution fingerprints and authentication policy record. |
| `build-artifacts/release-input/`    | Verified target files, SBOM and report.                     |

Failure preserves directories already produced. The resulting AppImage remains subject to formal release authentication; installation and native desktop integration require target-host verification.

## Image constitution

The digest-pinned Debian 13 Trixie slim base supplies glibc 2.41. Binaries may require symbols unavailable in Debian 12's glibc 2.36; verify older target environments before distributing. Signed APT updates may alter package inventories on reconstruction, so the base digest supplies no complete reproducibility guarantee. System packages are prescribed in `tooling/automation/docker/config/shell/packages.env`; architecture-specific Node.js and Rustup downloads undergo SHA-256 verification, and corresponding checksums must accompany upstream revisions. The Rustup declaration digest and installed component inventory are recorded and verified at startup.

The npm-bundled tar package receives the checksum-pinned compatible patch release prescribed in `downloads.env` to address CVE-2026-140242, with offline package-creation and locked-installation checks preserving npm's original dependency contract. Other tar advisories requiring a new major version remain subject to image auditing. npm and Cargo consume their respective lockfiles. The image provisioning scripts and fixtures enter through a read-only restricted build context without incorporation into the image. The build stage supplies distribution utilities; Electron Builder uses its own AppImage tools and the configured PNG. Python remains a host-side OCI verification dependency, outside the locked container build. The Electron executable, DuckDB libraries and Rust compatibility executable undergo unresolved-library checks; formal packaging extends those checks to the packaged application and worker.

## Validation and Audit Evidence

`docker.yml` delegates x64 and arm64 verification to `docker-target.yml` on native runners. The workflow may also be dispatched independently. For each target, the validator exercises context exclusion, resolved Compose paths and volume identities before constructing both image stages with OCI provenance and SBOM. Archive inspection verifies manifest, configuration, layer and attestation relationships; the loaded image must agree by configuration digest and actual uncompressed filesystem-layer digests, including the daemon-reported identities.

The pinned Trivy scanner examines both stages before either executes application validation. A completed scan reporting HIGH or CRITICAL findings returns status 10; ordinary validation proceeds to development startup, mount probes and distribution checks despite those findings. Scanner execution failure, diagnostic-write failure or any nonzero secret scan status precludes successful validation. Image metadata, vulnerability output and scan statuses are retained under `logs/docker-validation/`; secret findings remain within the disposable scanner. Development and build diagnostics are uploaded as workflow artifacts.

An audit receipt is issued after successful functional validation and completed scans of both stages with no secret findings. It binds the complete archived images, metadata, vulnerability reports and scan status records by SHA-256. Each target verifies that receipt on the originating runner and prints the verified scan statuses. Its separate Container image security audit job requires a successful verification result. Vulnerability findings remain recorded as status 10 and are advisory in ordinary validation; a successful job certifies completion and integrity of the audit, without certifying an absence of vulnerabilities. Missing reports, invalid receipts, scanner errors and secret findings remain disqualifying.

## Registry Distribution

The [Docker publication workflow](https://github.com/5uog/Ousia/actions/workflows/publish-docker.yml) distributes toolchain images through the following private GHCR repositories:

| Service       | Image                            |
| ------------- | -------------------------------- |
| `development` | `ghcr.io/5uog/ousia-development` |
| `linux-x64`   | `ghcr.io/5uog/ousia-build`       |
| `linux-arm64` | `ghcr.io/5uog/ousia-build`       |

Publication requires successful container and repository security audits under the documented advisory policy. The publication runners independently validate the exact archives destined for the private registry and preserve their vulnerability reports. Completed scans with vulnerability findings do not preclude publication under the Proprietor’s explicit authorization; scanner errors, secret findings, missing diagnostics and invalid audit evidence do. The findings remain visible in the workflow logs and artifacts. Architecture-specific references are pushed only after verification of the corresponding archive and audit receipt. The explicit `--require-clean-images` mode remains available for stricter standalone validation. The manifest job receives digest and descriptor metadata and verifies the composite index against the verified constituent descriptors, including their attestation annotations. Image tags incorporate the product version, full source commit, workflow run and attempt. An initialization reference bearing the tag `bootstrap` contains no operative toolchain and is inadmissible for development or distribution builds.

## Registry Consumption

Acquisition is contingent upon an independently authorized package entitlement. Authenticate with GHCR from the host (`docker login ghcr.io`) and ascertain the digest of the intended validated image. `DEVELOPMENT_IMAGE_REFERENCE` denotes its complete reference, including `@sha256:`:

```sh
export OUSIA_DOCKER_DEVELOPMENT_IMAGE="$DEVELOPMENT_IMAGE_REFERENCE"
docker compose pull development
docker compose run --rm --pull never development bash tooling/automation/docker/scripts/check.sh
```

For a Linux distribution build, `BUILD_IMAGE_REFERENCE` denotes the authorized digest-qualified build image. On x64:

```sh
export OUSIA_DOCKER_BUILD_X64_IMAGE="$BUILD_IMAGE_REFERENCE"
mkdir -p build-artifacts/docker/linux-x64
docker compose -f tooling/automation/docker/config/compose/build.yml pull linux-x64
docker compose -f tooling/automation/docker/config/compose/build.yml run --rm --pull never linux-x64
```

On arm64:

```sh
export OUSIA_DOCKER_BUILD_ARM64_IMAGE="$BUILD_IMAGE_REFERENCE"
mkdir -p build-artifacts/docker/linux-arm64
docker compose -f tooling/automation/docker/config/compose/build.yml pull linux-arm64
docker compose -f tooling/automation/docker/config/compose/build.yml run --rm --pull never linux-arm64
```

The default local image reference must be restored before Compose image construction. Downloaded toolchains remain subject to numeric ownership and cache-identity verification; their operation presupposes a separate source checkout and installation of locked dependencies.
