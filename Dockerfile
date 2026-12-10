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
    rm -f /etc/apt/apt.conf.d/docker-clean && apt-get update && apt-get upgrade -y && apt-get install -y --no-install-recommends \
    ca-certificates curl xz-utils git build-essential pkg-config libssl-dev util-linux \
    libasound2t64 libatk1.0-0t64 libatk-bridge2.0-0t64 libatspi2.0-0t64 libcairo2 libcups2t64 \
    libdbus-1-3 libdrm2 libgbm1 libglib2.0-0t64 libgtk-3-0t64 libnspr4 libnss3 \
    libpango-1.0-0 libpangocairo-1.0-0 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 \
    libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 \
    libxrender1 libxss1 libxtst6 libgl1 libatomic1 libsecret-1-0 \
    fonts-dejavu-core fonts-noto-cjk dbus-x11 xvfb xauth \
    && rm -rf /var/lib/apt/lists/*

# The source of version selection is the repository, not the image configuration.
RUN --mount=type=bind,source=.nvmrc,target=/tmp/.nvmrc \
    --mount=type=bind,source=package.json,target=/tmp/package.json \
    --mount=type=bind,source=rust-toolchain.toml,target=/tmp/rust-toolchain.toml \
    --mount=type=bind,source=tooling/docker/config/downloads.env,target=/tmp/downloads.env \
    --mount=type=bind,source=tooling/docker/scripts/refresh-npm-tar.sh,target=/tmp/refresh-npm-tar.sh \
    set -eu; \
    . /tmp/downloads.env; \
    case "$TARGETARCH" in \
      amd64) node_arch=x64; node_sha="$NODE_SHA256_AMD64"; rust_host=x86_64-unknown-linux-gnu; rustup_sha="$RUSTUP_SHA256_AMD64" ;; \
      arm64) node_arch=arm64; node_sha="$NODE_SHA256_ARM64"; rust_host=aarch64-unknown-linux-gnu; rustup_sha="$RUSTUP_SHA256_ARM64" ;; \
      *) exit 1 ;; \
    esac; \
    node_version="$(cat /tmp/.nvmrc)"; \
    node_archive="node-v${node_version}-linux-${node_arch}.tar.xz"; \
    curl --fail --silent --show-error --location "https://nodejs.org/dist/v${node_version}/${node_archive}" -o /tmp/node.tar.xz; \
    echo "$node_sha  /tmp/node.tar.xz" | sha256sum --check; \
    tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 --no-same-owner; \
    npm_version="$(node -p 'require("/tmp/package.json").engines.npm')"; \
    test "$(node -p 'require("/tmp/package.json").engines.node')" = "$node_version"; \
    test "$(node -p 'require("/tmp/package.json").packageManager')" = "npm@$npm_version"; \
    test "$(node -p 'process.versions.node')" = "$node_version"; \
    test "$(npm --version)" = "$npm_version"; \
    curl --fail --silent --show-error --location "https://registry.npmjs.org/tar/-/tar-${NPM_TAR_VERSION}.tgz" -o /tmp/npm-tar.tgz; \
    bash /tmp/refresh-npm-tar.sh /tmp/downloads.env /tmp/npm-tar.tgz; \
    rm /tmp/npm-tar.tgz; \
    curl --fail --silent --show-error --location "https://static.rust-lang.org/rustup/archive/${RUSTUP_VERSION}/${rust_host}/rustup-init" -o /tmp/rustup-init; \
    echo "$rustup_sha  /tmp/rustup-init" | sha256sum --check; \
    chmod +x /tmp/rustup-init; \
    CARGO_HOME=/opt/cargo /tmp/rustup-init -y --no-modify-path --default-toolchain none --default-host "$rust_host"; \
    cd /tmp; \
    export CARGO_HOME=/opt/cargo; \
    rustup set auto-self-update disable; \
    rustup toolchain install --no-self-update; \
    rust_active="$(rustup show active-toolchain)"; \
    rust_toolchain="${rust_active%% *}"; \
    rustup default "$rust_toolchain"; \
    printf '%s\n' "$rust_toolchain" > "$RUSTUP_HOME/ousia-toolchain"; \
    sha256sum rust-toolchain.toml > "$RUSTUP_HOME/ousia-toolchain.sha256"; \
    rustup component list --installed > /tmp/rust-components; \
    LC_ALL=C sort /tmp/rust-components > "$RUSTUP_HOME/ousia-components"; \
    rm /tmp/rust-components; \
    rm -rf /tmp/node.tar.xz /tmp/rustup-init

ENV HOME=/home/ousia

RUN set -eu; \
    test "$USER_UID" -gt 0 && test "$USER_GID" -gt 0; \
    if ! getent group "$USER_GID" >/dev/null; then groupadd --gid "$USER_GID" ousia; fi; \
    useradd --uid "$USER_UID" --gid "$USER_GID" --create-home --shell /bin/bash ousia; \
    install -d -o "$USER_UID" -g "$USER_GID" /workspace /artifacts "$HOME/.cache" "$CARGO_HOME" "$npm_config_cache" "$ELECTRON_CACHE" "$ELECTRON_BUILDER_CACHE"

WORKDIR /workspace

FROM common AS development

RUN install -d -o "$USER_UID" -g "$USER_GID" \
    /workspace/node_modules /workspace/engine/target /workspace/build-artifacts /workspace/dist

USER ousia
CMD ["sleep", "infinity"]

FROM common AS build

# AppImage uses the pinned Electron Builder toolset and its static runtime.
RUN --mount=type=cache,id=ousia-apt-trixie-${TARGETARCH},target=/var/cache/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends \
    file unzip zip \
    && rm -rf /var/lib/apt/lists/*

ENV APPIMAGE_EXTRACT_AND_RUN=1

USER ousia
CMD ["bash"]
