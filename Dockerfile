# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

# Official Debian multi-platform index; glibc is required by Electron and DuckDB.
FROM debian:trixie-20261123-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS common

ARG TARGETARCH
ARG USER_UID=1000
ARG USER_GID=1000

ENV RUSTUP_HOME=/opt/rustup \
    PATH=/opt/cargo/bin:$PATH \
    CARGO_HOME=/home/ousia/.cache/cargo \
    npm_config_cache=/home/ousia/.cache/npm \
    ELECTRON_CACHE=/home/ousia/.cache/electron \
    ELECTRON_BUILDER_CACHE=/home/ousia/.cache/electron-builder

RUN --mount=type=cache,id=ousia-apt-trixie-${TARGETARCH},target=/var/cache/apt,sharing=locked \
    --mount=type=bind,target=/run/ousia-inputs \
    bash /run/ousia-inputs/tooling/automation/docker/scripts/provisioning/install-system.sh common

RUN --mount=type=bind,target=/run/ousia-inputs \
    bash /run/ousia-inputs/tooling/automation/docker/scripts/provisioning/install-toolchain.sh "$TARGETARCH"

ENV HOME=/home/ousia

WORKDIR /workspace

RUN --mount=type=bind,target=/run/ousia-inputs \
    bash /run/ousia-inputs/tooling/automation/docker/scripts/provisioning/setup-user.sh common "$USER_UID" "$USER_GID"

FROM common AS development

RUN --mount=type=bind,target=/run/ousia-inputs \
    bash /run/ousia-inputs/tooling/automation/docker/scripts/provisioning/setup-user.sh development "$USER_UID" "$USER_GID"

USER ousia
CMD ["sleep", "infinity"]

FROM common AS build

# AppImage uses the pinned Electron Builder toolset and its static runtime.
RUN --mount=type=cache,id=ousia-apt-trixie-${TARGETARCH},target=/var/cache/apt,sharing=locked \
    --mount=type=bind,target=/run/ousia-inputs \
    bash /run/ousia-inputs/tooling/automation/docker/scripts/provisioning/install-system.sh build

ENV APPIMAGE_EXTRACT_AND_RUN=1

USER ousia
CMD ["bash"]
