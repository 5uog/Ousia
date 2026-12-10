# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

# Check the installed default toolchain before rustup can resolve an override.
node_version=$(cat .nvmrc)
npm_version=$(node -p 'require("./package.json").engines.npm')
test "$(node -p 'require("./package.json").engines.node')" = "$node_version"
test "$(node -p 'require("./package.json").packageManager')" = "npm@$npm_version"
test "$(node -p 'process.versions.node')" = "$node_version"
test "$(npm --version)" = "$npm_version"

rust_version=$(python3 -c 'import tomllib; print(tomllib.load(open("rust-toolchain.toml", "rb"))["toolchain"]["channel"])')
components=$(python3 -c 'import tomllib; print("\n".join(tomllib.load(open("rust-toolchain.toml", "rb"))["toolchain"]["components"]))')
(
  cd /tmp
  test "$(rustc --version | cut -d ' ' -f 2)" = "$rust_version"
  test "$(cargo --version | cut -d ' ' -f 2)" = "$rust_version"
  installed=$(rustup component list --installed)
  for component in $components; do
    printf '%s\n' "$installed" | grep -E "^${component}(-|$)" >/dev/null
  done
)
