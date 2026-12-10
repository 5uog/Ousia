# Ousia

A local desktop application for personal asset simulation.

The name derives from the Ancient Greek οὐσία (_ousia_), which denoted property, wealth or an estate in ordinary usage. In the Greek New Testament, the word occurs in Luke 15:12–13 in reference to the estate apportioned to the younger son and subsequently squandered. This proprietary sense informs the name of the application. See [Liddell–Scott–Jones, _A Greek–English Lexicon_, s.v. οὐσία](https://atlas.perseus.tufts.edu/dictionaries/entry/urn%3Acite2%3Ascaife-viewer%3Adictionaries.v1%3Alsj-n76029/) and the [Greek New Testament Dictionary](https://www.billmounce.com/greek-dictionary/ousia).

## Container development and builds

Docker Engine with BuildKit and Docker Compose v2 provides native Linux development and distribution builds. The Debian Bookworm base uses a fixed multi-platform digest. Its glibc runtime supports Electron and the DuckDB native bindings. APT retrieves signed security updates; rebuilding at a later date can change system package versions. The existing `.nvmrc`, `package.json` and `rust-toolchain.toml` select the toolchain. The download checksums must be renewed when the corresponding upstream release changes.

Use a dedicated checkout containing the complete tracked repository. Keep private financial records, credentials and other personal files outside that checkout: development binds the checkout into the container. Review VS Code credential forwarding settings independently. The Docker build context admits only the toolchain inputs. Neither the host home directory nor the Docker socket is mounted. On Linux, set the container identity to the non-root checkout owner's identity before building the image. The Compose configuration defaults to UID and GID 1000 for Docker Desktop.

```sh
export OUSIA_DOCKER_UID="$(id -u)"
export OUSIA_DOCKER_GID="$(id -g)"
docker compose build development
docker compose run --rm development bash tooling/docker/scripts/check.sh
```

For VS Code, install the Dev Containers extension and reopen the checkout in the container. Dependency installation uses the existing `deps:ci` command and `cargo fetch --locked`. The workspace uses the existing editor recommendations and settings. Named volumes retain downloaded packages and isolate native build products from the host; rebuild the image after changing the toolchain and remove the development volumes when changing architecture or ownership. The container-specific Electron compatibility test uses a virtual display and disables the Chromium sandbox only for that test invocation. The container runs as a non-root user with no added capabilities. Desktop sandbox and real display behavior remain subject to native OS validation.

For an architecture-matched distribution build, first commit the intended source revision locally. The build service mounts only the checkout Git directory and clones the committed checkout into its own working directory, invokes `npm run build`, executes the packaged compatibility test and collects the existing verified distribution artifacts. Each invocation preserves diagnostics and outputs in a separate run directory.

```sh
mkdir -p build-artifacts/docker/linux-x64
docker compose -f docker-compose.build.yml build linux-x64
docker compose -f docker-compose.build.yml run --rm linux-x64
```

For Linux arm64, replace `linux-x64` with `linux-arm64` in all three commands and use an arm64 Docker host. Architecture emulation is not a substitute for the native validation matrix. Linux builds produce the configured AppImage. Windows x64 uses the existing native MSVC, NSIS and MSI path; cross-building those artifacts from Linux is unsupported until their native worker, installer generation and authentication contracts have been independently established. macOS x64 and arm64 retain their native packaging and signing paths. Existing OS-specific CI and release workflows remain authoritative for those results.

The Docker validation workflow builds and tests both image stages on native Linux x64 and arm64 runners. It checks image layers, build provenance, SBOM and vulnerabilities before the images are eligible for publication. The publication workflow repeats validation on the exact images before sending them directly to the private registry. Only digest metadata is transferred between publishing jobs; image archives are not uploaded as public repository workflow artifacts. The publication workflow is manually dispatched on the main branch of the authorized repository and requires the `OUSIA_DOCKER_PUBLICATION` repository variable to be `true`, the `docker-publication` environment and two pre-existing private GHCR packages (`ousia-development` and `ousia-build`) with workflow write access. Configure environment approval and package access before enabling the variable. The workflow does not change package visibility. Tags include the product version, full Git commit, workflow run ID and run attempt; architecture-specific references are combined into a manifest whose constituent digests are checked against the validated archives. These images contain the toolchain only, and do not include proprietary application source or user data. A separate source checkout and its locked dependencies are required for use.

## Licensing

The proprietary material in this repository is subject to the reservation of rights stated in [LICENSE](LICENSE). Authorized executable distributions are subject to the End-User License Agreement ([English](LICENSES/EULA.en.txt), [日本語](LICENSES/EULA.ja.txt)). Independently licensed third-party constituents remain subject to their respective terms.

The use of the product designation and emblem is addressed in the [Trademark and Product Identification Policy](TRADEMARK.md).

## Support and Security

Technical support and the reporting of ordinary defects are governed by the [Support Policy](SUPPORT.md). The confidential procedure for reporting suspected vulnerabilities is prescribed in the [Security Policy](SECURITY.md).

## Privacy and Governance

The [Privacy and Data Handling Policy](PRIVACY.md) describes the implemented data-processing arrangements. Authority over the development and publication of Ousia is constituted under [GOVERNANCE.md](GOVERNANCE.md). The terms of [external participation](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) govern participation in the repository.
