# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/docker/scripts/dependencies.sh
npm run check
node --test tooling/test/javascript/distribution/distribution.test.mjs tooling/test/javascript/distribution/update-signature.test.mjs tooling/test/javascript/distribution/release-bundle.test.mjs tooling/test/javascript/distribution/release-attestation.test.mjs tooling/test/javascript/distribution/native-authentication.test.mjs
xvfb-run -a npm run test:compatibility
# Resolve the actual linked objects after the Electron compatibility test has installed its runtime.
verify_libraries() {
  libraries=$(LC_ALL=C ldd "$1")
  printf '%s\n' "$libraries"
  if grep -F 'not found' <<< "$libraries"; then exit 1; fi
}

verify_libraries "$(node -p 'require("electron")')"
find node_modules/@duckdb -type f -name '*.node' -print0 | while IFS= read -r -d '' binding; do
  verify_libraries "$binding"
done
npm run verify:licenses
