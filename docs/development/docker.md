# Docker development and distribution builds

## Supported execution environments

Docker Engine with BuildKit and Docker Compose v2, or Docker Desktop configured for Linux containers, provides the development and Linux distribution environments. Run all host commands from the repository root in a complete, ordinary Git checkout. Linked worktrees whose `.git` is a file are outside the current build service contract. Git must be available on the host for committing the distribution source. Docker supplies Node.js, npm and Rust; installing these toolchains on the host is unnecessary for container-only work.

| Service       | Platform                | Responsibility                                            |
| ------------- | ----------------------- | --------------------------------------------------------- |
| `development` | Linux host architecture | Source editing, dependency installation and quality gates |
| `linux-x64`   | `linux/amd64`           | Native Linux x64 AppImage and distribution verification   |
| `linux-arm64` | `linux/arm64`           | Native Linux arm64 AppImage and distribution verification |

The native validation matrix uses an architecture-matched Linux host. Docker Desktop executes Linux containers in its Linux virtual machine. An emulated architecture does not establish native execution compatibility.

## Host preparation

Use a dedicated checkout without personal financial records, private keys or credentials. The development service binds the entire checkout at `/workspace`; `.dockerignore` governs image construction only. Keep private data outside the checkout, including ignored and untracked files. Neither Compose file mounts the host home directory or Docker socket. The distribution service binds the checkout's `.git` directory read-only, so its Git configuration and history must also be suitable for the container.

Confirm Docker is running:

```sh
docker version
docker compose version
docker buildx version
docker info --format '{{.OSType}}/{{.Architecture}}'
```

On Linux, use the numeric identity of the non-root checkout owner. Export these variables in the shell that starts Compose or VS Code:

```sh
export OUSIA_DOCKER_UID="$(id -u)"
export OUSIA_DOCKER_GID="$(id -g)"
```

For Docker Desktop, the defaults are UID and GID 1000. On Windows, PowerShell can set the variables explicitly when a different identity is needed:

```powershell
$env:OUSIA_DOCKER_UID = '1000'
$env:OUSIA_DOCKER_GID = '1000'
```

Git may report different ownership for a checkout mounted by Docker Desktop. Compose grants Git access to the development checkout at `/workspace` or the read-only build source at `/source`, according to the service. The development exception is limited to the container process environment. The build service records its exception in the private container user configuration before cloning, so Git can read it in the clone subprocess. No host Git configuration is changed. Use only a trusted checkout.

These settings must agree with the image user and the writable mounts. If a published image has a different identity, rebuild locally with the appropriate arguments. Select a Compose project scope with `OUSIA_DOCKER_CACHE_SCOPE` in the launching environment or in a local `.env` containing only non-secret Compose settings. The default scope is `local`. The development and distribution services use separate project names. Compose derives volume names from the scoped project name and the logical volume key, so volumes from different scopes carry different project labels. Set `OUSIA_DOCKER_PROJECT` to a distinct lowercase project prefix for each concurrent checkout. Do not override the derived name with `COMPOSE_PROJECT_NAME` or `--project-name` unless the override also uniquely identifies the checkout, service group and scope.

## Command-line development

Build the development image and start the service:

```sh
docker compose build development
docker compose up -d development
docker compose exec development bash tooling/docker/scripts/dependencies.sh
```

If startup fails, inspect the stopped service before recreating it:

```sh
docker compose ps -a
docker compose logs --no-color development
```

Enter the development shell:

```sh
docker compose exec development bash
```

From that shell, the existing project commands remain available:

```sh
npm run format:check
npm run lint
npm run typecheck
npm run verify
npm run check
xvfb-run -a npm run test:compatibility
```

For the complete container-specific validation sequence, including the distribution regression tests, linked library checks and license verification, run the following from the host while the development service is running:

```sh
docker compose exec development bash tooling/docker/scripts/check.sh
```

Keep the default pseudo-terminal allocation for interactive validation so that the existing terminal renderer can display ANSI status colors. The `-T` option disables pseudo-terminal allocation and is appropriate for unattended CI or redirected output. To request colors explicitly in a non-interactive invocation, use `docker compose exec -T -e FORCE_COLOR=1 development bash tooling/docker/scripts/check.sh`. Diagnostic files remain independent of terminal color selection.

A nonzero command status indicates a failed validation step. Inspect the reported log before rerunning the command. Do not run the container-specific validation script directly in the host shell.

Stop the development service when work is finished:

```sh
docker compose down
```

The named volumes retain npm and Cargo downloads, Electron binaries and builder downloads. Development dependencies, native compilation products, build output and distribution output are isolated from the corresponding host directories. Use the container shell to inspect those generated files. For host-accessible distribution output, use the distribution service described below.

The shared download-cache volume holds the identity record for its Compose scope, including the architecture, installed toolchain, system package inventory and numeric owner. Startup rejects populated managed directories when the corresponding identity record is missing. Image provisioning and startup npm queries use temporary caches, so they cannot seed a fresh managed volume before its identity has been established. Keep all volumes in a scope together. A mismatch fails before the managed dependency installation. Stop the service using its current scope before selecting a fresh scope when changing these conditions. Rebuild after changing `.nvmrc`, the toolchain fields in `package.json`, `rust-toolchain.toml` or the image definition. Reinstall dependencies after changing either lockfile. For example, to replace an incompatible development scope in a disposable checkout, stop its service and remove that scope's volumes with `docker compose down --volumes` before rebuilding. This deletes that scope's cached dependencies and generated files. Host development logs remain in the checkout. Do not run dependency installation concurrently against a shared development volume.

When migrating from the earlier volume naming scheme, stop the old service using the old Compose definition before applying the new configuration. Existing volumes remain under the old project label; the new scoped projects do not attach or delete those volumes. Recover any required generated files before removing a legacy volume.

The development image supplies a virtual display for compatibility tests. The `OUSIA_DOCKER_HEADLESS` setting selects `--no-sandbox` only in the existing compatibility test's Electron invocation. The container is non-root, drops all Linux capabilities and disallows privilege escalation. The ordinary desktop application is not configured for graphical forwarding through Docker. Use the native host `npm run dev` environment for interactive GUI work and native sandbox verification.

### Development diagnostics

Development commands write diagnostic files and quality gate summaries to `/workspace/logs/`. The checkout bind mount makes these files available in the host repository's `logs/` directory, including after the development container stops or is removed. The project commands display paths inside the checkout relative to the repository root, using forward slashes. This applies to diagnostic files, repository exports and other file references in project messages. Absolute paths outside the checkout retain their location. Interactive terminal output also removes the checkout prefix from recognizable absolute path references emitted by external tools. Captured command data and stored report data retain their existing contracts. When the host VS Code terminal starts in the repository root, hold the Control key and click a reported path to open a shared file in the editor. The same path resolves within a Dev Container. Files isolated in container-only volumes require access from the Dev Container or an explicit copy to the host. Distribution builds use the separate run directory described below. To list the diagnostic files from PowerShell:

```powershell
Get-ChildItem .\logs -Recurse -File
```

If migrating from a development service that mounted a separate log volume, copy the existing logs before recreating that container. Run these commands from the host repository root:

```sh
mkdir -p logs
docker compose cp development:/workspace/logs/. ./logs/
```

On Windows, use the following PowerShell commands instead:

```powershell
New-Item -ItemType Directory -Force .\logs
docker compose cp development:/workspace/logs/. ./logs/
```

After recovering the existing logs and updating the Compose definition, recreate the service:

```sh
docker compose up -d --force-recreate development
```

The old log volume is no longer mounted. The host log directory remains excluded from Git and the Docker build context. Do not delete the old volume until the recovered files have been checked. Both Docker validation and publication workflows retain development diagnostics as workflow artifacts.

## VS Code Dev Container

1. Install the VS Code Dev Containers extension and ensure Docker is running.
2. Open the dedicated checkout after configuring the host identity and cache scope as required.
3. Run **Dev Containers: Reopen in Container** from the Command Palette.
4. Allow the post-creation dependency installation to finish. Use the integrated terminal and existing workspace tasks for editing and validation.

The root `docker-compose.yml` loads `tooling/docker/config/compose/development.yml`. The Dev Container reuses the root entry, its development service and the existing `.vscode/` settings. Its recommended extensions include the TypeScript-related linting tools and Rust Analyzer. The installation hook invokes the locked dependency installer; the start hook verifies the toolchain and cache identity. If the toolchain changes, select a compatible scope and run **Dev Containers: Rebuild Container**. When only dependency lockfiles change, rerun `bash tooling/docker/scripts/dependencies.sh` in the integrated terminal.

VS Code can forward local Git credentials and SSH agents independently of the Compose mounts. Review [VS Code credential forwarding](https://code.visualstudio.com/remote/advancedcontainers/sharing-git-credentials) and use a host session without personal credentials or agent access when isolation is required. The Compose configuration does not govern credentials injected by an editor extension.

## Linux distribution builds

Commit the intended source revision before running a build. The service clones the committed source from the read-only Git mount into its private workspace. The read-only startup script is checked against the selected committed revision before cloning; its working-tree content must match that revision. Uncommitted working-tree changes are not part of the distribution source. The image must match the committed toolchain definitions. The service runs the existing quality gates followed by `npm run build`, the packaged compatibility test and the existing release-target collection procedure.

On an x64 Docker host:

```sh
mkdir -p build-artifacts/docker/linux-x64
docker compose -f tooling/docker/config/compose/build.yml build linux-x64
docker compose -f tooling/docker/config/compose/build.yml run --rm --pull never linux-x64
```

On an arm64 Docker host:

```sh
mkdir -p build-artifacts/docker/linux-arm64
docker compose -f tooling/docker/config/compose/build.yml build linux-arm64
docker compose -f tooling/docker/config/compose/build.yml run --rm --pull never linux-arm64
```

On Windows with Docker Desktop, use PowerShell to create the corresponding host output directory before running the selected Compose commands:

```powershell
New-Item -ItemType Directory -Force build-artifacts/docker/linux-x64
```

Replace `linux-x64` with `linux-arm64` for an arm64 Docker host. The output directory must exist and be writable by the image user. Each build invocation creates a separate `run-*` directory below the selected architecture's output directory.

| Output within the run directory     | Contents                                                    |
| ----------------------------------- | ----------------------------------------------------------- |
| `logs/`                             | Existing tooling diagnostic logs                            |
| `dist/`                             | Distribution files and unpacked application                 |
| `build-artifacts/distribution.json` | Distribution fingerprints and authentication record         |
| `build-artifacts/release-input/`    | Verified distribution files, SBOM and report for the target |

Failed builds retain the directories that have already been generated. These Linux artifacts remain subject to the existing release signing and publication process. The Docker image itself is not an application distribution.

## Native OS boundaries

| Platform            | Existing distribution contract                   | Container boundary                                                                                                                |
| ------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Windows x64         | MSVC Rust worker, NSIS and MSI                   | The Linux container does not implement or attest these native Windows paths.                                                      |
| macOS x64 and arm64 | Native Rust worker, PKG and macOS authentication | Retain the native macOS CI and signing environment.                                                                               |
| Linux x64 and arm64 | Native Rust worker and AppImage                  | Build and verify on architecture-matched Linux; native desktop integration and application installation require their own checks. |

The formal target is selected by the existing `distribution()` contract from the executing Node.js platform and architecture. A Linux process therefore cannot select a Windows target merely by changing an Electron Builder flag. Windows cross-builds would require a verified MSVC toolchain and native worker, compatible NSIS and MSI generation, license handling and the existing authentication checks. No such cross-build path is established here. A macOS distribution retains its existing native build and authentication path. Do not treat container success as evidence of native Windows or macOS execution.

## Image composition and verification

The Debian 13 Trixie slim base uses a fixed multi-platform digest. The move from Debian 12 provides system packages with security fixes unavailable in the previous base. The image uses glibc 2.41. Native code compiled in the image can require newer library symbols than the previous glibc 2.36 build environment. Verify the generated AppImage and native executables on each supported older Linux environment before distributing those artifacts. The native release workflow retains its existing build environments. APT obtains signed system updates, so package inventories can change on rebuilding; the base reference alone does not make all layers byte-for-byte reproducible. The version declarations in `.nvmrc`, `package.json` and `rust-toolchain.toml` determine the toolchain. The Node.js and Rustup downloads are checked against the recorded architecture-specific SHA-256 digests. Update the associated checksum when the upstream release changes. The container updates the tar package bundled with npm to the checksum-pinned compatible patch release in `downloads.env`. The image build checks the original dependency contract and exercises package creation and locked installation using an offline fixture. The repository npm version stays fixed. This update addresses CVE-2026-140242; the other tar advisories requiring a new major release remain subject to the full image audit. npm installs from `package-lock.json`; Cargo resolves from `engine/Cargo.lock` in locked mode.

The common image contains the compiler, Git, development libraries and the Electron runtime libraries. System package selection is declared in `tooling/docker/config/shell/packages.env`. The image build invokes the provisioning scripts through a read-only context mount restricted by `.dockerignore`; it does not copy the scripts or fixture into the image. Rustup reads the repository toolchain declaration directly during image construction. Its declaration digest and installed component inventory are recorded in the image. Container startup checks these records before using the toolchain, so a changed declaration requires an image rebuild. The current locked container build does not require Python; the host-side OCI archive verifier continues to use it. Its shared archive operations are in `tooling/docker/src/oci/`; host tests exercise the OCI and Docker save contracts separately. Shell configuration is grouped in `tooling/docker/config/shell/`. The build stage adds distribution utilities. Electron Builder uses its own AppImage toolset with the static runtime; the configured PNG icon is consumed directly. System image conversion, FUSE 2 and SquashFS generation packages are unnecessary for the configured target. The actual Electron executable, DuckDB native libraries and Rust compatibility executable are checked for unresolved dynamic dependencies. The build stage also checks the packaged executable and Rust worker. This does not substitute for executing the AppImage installation and license dialogs on the target desktop.

The Security audit workflow calls `docker.yml` on pushes to `main`, pull requests, manual dispatch and its daily schedule. The Docker workflow also supports independent manual dispatch.

The matrix delegates each architecture to `docker-target.yml`, which checks the build context against harmless exclusion fixtures, validates both Compose definitions against resolved host paths and named-volume identities, builds both image stages and runs the development and distribution contracts on native x64 and arm64 runners. Development validation starts the Compose service with its default command, exercises it through container execution and retains startup logs. The OCI archives are inspected layer by layer and their manifest, configuration, layer digests, provenance and SBOM relationships are checked. The pinned Trivy image performs vulnerability and secret scans. The saved image is checked against the verified archive by its configuration digest and the digest of each actual uncompressed filesystem layer. The validation also checks the filesystem layer identities reported by the Docker daemon. Both stages are scanned before either image is executed for application validation. Vulnerability reports, image metadata and scan exit codes are retained in `logs/docker-validation/` and uploaded with the development diagnostics. The secret scan report stays inside the disposable scanner container.

A completed vulnerability scan reports HIGH and CRITICAL findings with exit status 10; ordinary Docker validation continues through the development and distribution contracts when such findings exist. A scanner execution failure, report-writing failure or nonzero secret scan status fails validation. The checksum record required for publication is issued only after successful application validation with both image stages free of findings at the configured audit severities and no secret findings. Receipt verification requires the exact complete set of both archived images, their metadata and their clean scan status records.

Each architecture verifies that record on the runner holding the original archives. The result is passed to a separate Container image security audit job, which fails on a missing or rejected receipt even if the functional validation succeeds. No image rebuild or archive transfer is needed for that decision. The OS-specific CI and native release builds remain independent; the release workflow calls the dependency, workflow and history audits without invoking Docker validation.

## Private registry publication and consumption

The `publish-docker.yml` workflow is manually dispatched on `main` in the authorized repository. It requires the `OUSIA_DOCKER_PUBLICATION` repository variable to be `true`, the `docker-publication` environment and pre-existing private GHCR packages named `ousia-development` and `ousia-build` with workflow write access. Configure environment approval and package access before enabling publication. The workflow verifies private visibility and owner identity through the authenticated package metadata endpoint. If the workflow token cannot access that endpoint, an optional environment secret named `OUSIA_DOCKER_VISIBILITY_TOKEN` may supply an owner-authorized classic token with `read:packages` only. Registry writes still use `GITHUB_TOKEN`. Failure to establish private visibility prevents publication.

Publication invokes Docker validation with its strict audit jobs as a prerequisite. Its separate security call excludes the redundant Docker invocation. Publication repeats validation for the exact image archives with `--require-clean-images` before pushing their architecture-specific references. This mode also prevents application validation from executing images with reported vulnerability findings. Only digest and descriptor metadata passes between publishing jobs. The resulting multi-platform index is checked against the validated descriptors, including their platform and attestation annotations. Tags identify the product version, full commit SHA, workflow run ID and run attempt. The images contain the toolchain; a separate source checkout and locked dependency installation remain necessary.

To consume an authorized private image, authenticate on the host using `docker login ghcr.io`, obtain its verified digest from the package registry and set the appropriate complete image reference. The following commands use variables that you must set to actual authorized references containing `@sha256:` before execution:

```sh
export OUSIA_DOCKER_DEVELOPMENT_IMAGE="$DEVELOPMENT_IMAGE_REFERENCE"
docker compose pull development
docker compose run --rm --pull never development bash tooling/docker/scripts/check.sh
```

For the build service, set `OUSIA_DOCKER_BUILD_X64_IMAGE` or `OUSIA_DOCKER_BUILD_ARM64_IMAGE` to the corresponding complete reference, then use the selected service's `docker compose -f tooling/docker/config/compose/build.yml pull` and `run --rm --pull never` commands. Create its host output directory as described above. Do not run Compose `build` with a digest-qualified image reference; use the default local image reference to rebuild. Confirm that the registry image's numeric user matches the host mounts before use. The local toolchain and cache verification also applies to downloaded images.

Publication does not change package visibility or confer additional rights to proprietary material. See the [repository protection policy](../security/repository-protection.md), [threat model](../security/threat-model.md) and [license](../../LICENSE).
