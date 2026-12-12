# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)
. "$source_root/tooling/automation/docker/config/shell/downloads.env"
. "$source_root/tooling/automation/docker/config/shell/layout.env"

case "$1" in
  amd64)
    node_arch=x64
    node_sha="$NODE_SHA256_AMD64"
    rust_host=x86_64-unknown-linux-gnu
    rustup_sha="$RUSTUP_SHA256_AMD64"
    ;;
  arm64)
    node_arch=arm64
    node_sha="$NODE_SHA256_ARM64"
    rust_host=aarch64-unknown-linux-gnu
    rustup_sha="$RUSTUP_SHA256_ARM64"
    ;;
  *) exit 1 ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Provisioning runs before the runtime user and its persistent cache exist.
export npm_config_cache="$work/npm-cache"
export npm_config_logs_dir="$work/npm-logs"

node_version=$(cat "$source_root/$DOCKER_NODE_DECLARATION")
node_archive="node-v${node_version}-linux-${node_arch}.tar.xz"
node_download="$work/$node_archive"

curl --fail --silent --show-error --location "https://nodejs.org/dist/v${node_version}/${node_archive}" -o "$node_download"
printf '%s  %s\n' "$node_sha" "$node_download" | sha256sum --check
tar -xJf "$node_download" -C "$DOCKER_NODE_PREFIX" --strip-components=1 --no-same-owner

npm_directory=$(npm root -g)/npm
node "$source_root/tooling/automation/docker/scripts/javascript/verify-node.mjs" \
  "$source_root" "$npm_directory" "$NPM_TAR_BUNDLED_VERSION" \
  "$DOCKER_NODE_DECLARATION" "$DOCKER_NPM_TAR_PACKAGE" "$(npm --version)"

npm_tar="$work/npm-tar.tgz"
curl --fail --silent --show-error --location "https://registry.npmjs.org/tar/-/tar-${NPM_TAR_VERSION}.tgz" -o "$npm_tar"
bash "$source_root/tooling/automation/docker/scripts/provisioning/refresh-npm-tar.sh" "$source_root" "$npm_tar"

node "$source_root/tooling/automation/docker/scripts/javascript/verify-node.mjs" \
  "$source_root" "$npm_directory" "$NPM_TAR_VERSION" \
  "$DOCKER_NODE_DECLARATION" "$DOCKER_NPM_TAR_PACKAGE" "$(npm --version)"

rustup_download="$work/rustup-init"
curl --fail --silent --show-error --location "https://static.rust-lang.org/rustup/archive/${RUSTUP_VERSION}/${rust_host}/rustup-init" -o "$rustup_download"
printf '%s  %s\n' "$rustup_sha" "$rustup_download" | sha256sum --check
chmod +x "$rustup_download"

export CARGO_HOME="$DOCKER_RUSTUP_CARGO_HOME"
"$rustup_download" -y --no-modify-path --default-toolchain none --default-host "$rust_host"

cd "$source_root"
rustup set auto-self-update disable
rustup toolchain install --no-self-update

rust_active=$(rustup show active-toolchain)
rust_toolchain=${rust_active%% *}
rustup default "$rust_toolchain"

printf '%s\n' "$rust_toolchain" > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_RECORD"
sha256sum "$DOCKER_RUST_DECLARATION" > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_HASH"
sha256sum "${DOCKER_TOOLCHAIN_INPUTS[@]}" > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_INPUT_HASH"
rustup component list --installed | LC_ALL=C sort > "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_COMPONENTS"
