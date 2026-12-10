# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. "$1"
archive=$2
printf '%s  %s\n' "$NPM_TAR_SHA512" "$archive" | sha512sum --check

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

export npm_config_cache="$work/cache"
npm_directory=$(npm root -g)/npm
installed="$npm_directory/node_modules/tar"
replacement="$work/replacement"

# Reject a changed npm layout or additional nested copies of the package.
mapfile -t copies < <(find "$npm_directory" -path '*/node_modules/tar/package.json' -type f)
test "${#copies[@]}" -eq 1
test "${copies[0]}" = "$installed/package.json"
test ! -e "$npm_directory/npm-shrinkwrap.json"
test ! -e "$npm_directory/package-lock.json"

mkdir "$replacement"
tar -xzf "$archive" -C "$replacement" --strip-components=1 --no-same-owner --no-same-permissions

node --input-type=commonjs - "$npm_directory" "$installed" "$replacement" "$NPM_TAR_BUNDLED_VERSION" "$NPM_TAR_VERSION" <<'NODE'
const assert = require("node:assert/strict");
const { join } = require("node:path");
const [npmDirectory, installed, replacement, oldVersion, newVersion] = process.argv.slice(2);
const npm = require(join(npmDirectory, "package.json"));
const oldPackage = require(join(installed, "package.json"));
const newPackage = require(join(replacement, "package.json"));
const semver = require(require.resolve("semver", { paths: [npmDirectory] }));

assert.equal(oldPackage.version, oldVersion);
assert.equal(newPackage.version, newVersion);
assert.equal(newPackage.name, "tar");
assert.equal(oldPackage.name, newPackage.name);
assert(semver.satisfies(newVersion, npm.dependencies.tar));
assert(semver.satisfies(process.versions.node, newPackage.engines.node));

for (const key of ["dependencies", "optionalDependencies", "peerDependencies", "engines", "exports", "license"]) {
  assert.deepEqual(newPackage[key], oldPackage[key], key);
}
NODE

rm -rf "$installed"
mv "$replacement" "$installed"

# Exercise npm's actual package creation and extraction paths without network access.
mkdir "$work/source" "$work/consumer"
printf '%s\n' '{"name":"ousia-npm-probe","version":"1.0.0","main":"index.js"}' > "$work/source/package.json"
printf '%s\n' 'module.exports = 42;' > "$work/source/index.js"
(
  cd "$work/source"
  npm pack --offline --ignore-scripts --pack-destination "$work"
)
printf '%s\n' '{"name":"ousia-npm-consumer","version":"1.0.0","private":true,"dependencies":{"ousia-npm-probe":"file:../ousia-npm-probe-1.0.0.tgz"}}' > "$work/consumer/package.json"
(
  cd "$work/consumer"
  npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund
  npm ci --offline --ignore-scripts --no-audit --no-fund
  node -e 'require("node:assert/strict").equal(require("ousia-npm-probe"), 42)'
)
