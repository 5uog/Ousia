# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/automation/docker/config/shell/downloads.env
. tooling/automation/docker/config/shell/layout.env

# npm root initializes its log directory even when only querying installation paths.
# Keep those writes outside the managed volumes until their identity is accepted.
probe_cache=$(mktemp -d)
trap 'rm -rf "$probe_cache"' EXIT

npm_directory=$(npm --cache "$probe_cache" --logs-dir "$probe_cache" root -g)/npm
npm_version=$(npm --cache "$probe_cache" --logs-dir "$probe_cache" --version)
node tooling/automation/docker/scripts/javascript/verify-node.mjs \
  "$PWD" "$npm_directory" "$NPM_TAR_VERSION" \
  "$DOCKER_NODE_DECLARATION" "$DOCKER_NPM_TAR_PACKAGE" "$npm_version"

node_version=$(cat "$DOCKER_NODE_DECLARATION")

# The image records the toolchain declaration and the inventory installed by Rustup.
# Reject drift before invoking a proxy that could install an override toolchain.
sha256sum --check --quiet "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_HASH"
sha256sum --check --quiet "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_INPUT_HASH"
export RUSTUP_AUTO_INSTALL=0
rust_toolchain=$(cat "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_RECORD")
rust_version=${rust_toolchain%%-*}

test -n "$rust_toolchain"
test -n "$rust_version"

test "$(rustup default | cut -d ' ' -f 1)" = "$rust_toolchain"
test "$(rustup show active-toolchain | cut -d ' ' -f 1)" = "$rust_toolchain"

(
  cd /tmp
  test "$(rustc --version | cut -d ' ' -f 2)" = "$rust_version"
  test "$(cargo --version | cut -d ' ' -f 2)" = "$rust_version"

  installed=$(rustup component list --installed | LC_ALL=C sort)
  diff -u "$RUSTUP_HOME/$DOCKER_TOOLCHAIN_COMPONENTS" <(printf '%s\n' "$installed")
)

# Bind the persistent cache to the execution ABI, toolchain and numeric owner.
# A changed identity requires a separate Compose volume scope.
architecture=$(uname -m)
case "$architecture" in
  x86_64 | aarch64) ;;
  *) exit 1 ;;
esac

cache_root=$(dirname "$CARGO_HOME")
cache_contract="$cache_root/.ousia-toolchain"
identity=$(
  printf '%s\n' "$architecture" "$node_version" "$npm_version" "$NPM_TAR_VERSION" "$rust_version" "$(id -u)" "$(id -g)"
  sha256sum "$DOCKER_RUST_DECLARATION"
  sha256sum "${DOCKER_TOOLCHAIN_INPUTS[@]}"
  dpkg-query -W -f='${Package}=${Version}\n' | LC_ALL=C sort | sha256sum
)

exec 9>>"$cache_contract"
flock --exclusive 9

if [ -s "$cache_contract" ]; then
  diff -u "$cache_contract" <(printf '%s\n' "$identity")
else
  # An absent identity must not authorize an already populated sibling volume.
  for directory in "$cache_root" "${DOCKER_DEVELOPMENT_DIRS[@]}"; do
    if [ -d "$directory" ]; then
      entry=$(find "$directory" -mindepth 1 ! -type d ! -path "$cache_contract" -print -quit)
      if [ -n "$entry" ]; then
        printf '%s\n' "$entry" >&2
        exit 1
      fi
    fi
  done

  printf '%s\n' "$identity" >&9
fi

exec 9>&-
