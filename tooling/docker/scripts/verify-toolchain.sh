# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

# Check the Node.js and npm versions against the repository declarations.
node_version=$(cat .nvmrc)
npm_version=$(node -p 'require("./package.json").engines.npm')

test "$(node -p 'require("./package.json").engines.node')" = "$node_version"
test "$(node -p 'require("./package.json").packageManager')" = "npm@$npm_version"
test "$(node -p 'process.versions.node')" = "$node_version"
test "$(npm --version)" = "$npm_version"

. tooling/docker/config/downloads.env

npm_directory=$(npm root -g)/npm
test "$(node -p 'require(require.resolve("tar/package.json", { paths: [process.argv[1]] })).version' "$npm_directory")" = "$NPM_TAR_VERSION"

# The image records the toolchain declaration and the inventory installed by Rustup.
# Reject drift before invoking a proxy that could install an override toolchain.
sha256sum --check --quiet "$RUSTUP_HOME/ousia-toolchain.sha256"
export RUSTUP_AUTO_INSTALL=0
rust_toolchain=$(cat "$RUSTUP_HOME/ousia-toolchain")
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
  diff -u "$RUSTUP_HOME/ousia-components" <(printf '%s\n' "$installed")
)

# Bind the persistent cache to the execution ABI, toolchain and numeric owner.
# A changed identity requires a separate Compose volume scope.
architecture=$(node -p 'process.arch')
case "$architecture" in
  x64) test "$(uname -m)" = x86_64 ;;
  arm64) test "$(uname -m)" = aarch64 ;;
  *) exit 1 ;;
esac

cache_root=$(dirname "$CARGO_HOME")
cache_contract="$cache_root/.ousia-toolchain"
identity=$(
  printf '%s\n' "$architecture" "$node_version" "$npm_version" "$NPM_TAR_VERSION" "$rust_version" "$(id -u)" "$(id -g)"
  sha256sum rust-toolchain.toml
  dpkg-query -W -f='${Package}=${Version}\n' | LC_ALL=C sort | sha256sum
)

exec 9>>"$cache_contract"
flock --exclusive 9

if [ -s "$cache_contract" ]; then
  diff -u "$cache_contract" <(printf '%s\n' "$identity")
else
  # An absent identity must not authorize an already populated sibling volume.
  for directory in "$cache_root" node_modules engine/target build-artifacts dist; do
    if [ -d "$directory" ]; then
      entry=$(find "$directory" -mindepth 1 ! -type d ! -path "$cache_contract" -print -quit)
      test -z "$entry"
    fi
  done

  printf '%s\n' "$identity" >&9
fi

exec 9>&-
