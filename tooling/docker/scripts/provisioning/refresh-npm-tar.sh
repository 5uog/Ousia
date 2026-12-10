# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_root=$1
archive=$2
. "$source_root/tooling/docker/config/shell/downloads.env"
. "$source_root/tooling/docker/config/shell/layout.env"

printf '%s  %s\n' "$NPM_TAR_SHA512" "$archive" | sha512sum --check

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

export npm_config_cache="$work/cache"
npm_directory=$(npm root -g)/npm
installed="$npm_directory/node_modules/$DOCKER_NPM_TAR_PACKAGE"
replacement="$work/replacement"

# Reject a changed npm layout or additional nested copies of the package.
find "$npm_directory" -path "*/node_modules/$DOCKER_NPM_TAR_PACKAGE/package.json" -type f > "$work/copies"
mapfile -t copies < "$work/copies"
test "${#copies[@]}" -eq 1
test "${copies[0]}" = "$installed/package.json"
test ! -e "$npm_directory/npm-shrinkwrap.json"
test ! -e "$npm_directory/package-lock.json"

mkdir "$replacement"
tar -xzf "$archive" -C "$replacement" --strip-components=1 --no-same-owner --no-same-permissions

node "$source_root/tooling/docker/scripts/javascript/migrate-npm-tar.mjs" \
  "$source_root" "$npm_directory" "$installed" "$replacement" \
  "$NPM_TAR_BUNDLED_VERSION" "$NPM_TAR_VERSION" "$DOCKER_NPM_TAR_PACKAGE"

rm -rf "$installed"
mv "$replacement" "$installed"

# Exercise the actual npm package creation and extraction paths without network access.
node "$source_root/tooling/docker/scripts/javascript/probe-npm.mjs" "$source_root" "$work" "$npm_directory"
node "$source_root/tooling/docker/scripts/javascript/probe-npm-headers.mjs" "$source_root" "$work" "$npm_directory" "$DOCKER_NPM_TAR_PACKAGE"
