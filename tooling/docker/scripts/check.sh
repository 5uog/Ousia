# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/docker/scripts/dependencies.sh
npm run check

node --test test/javascript/docker/*.test.mjs
node --test \
  test/javascript/distribution/distribution.test.mjs \
  test/javascript/distribution/update-signature.test.mjs \
  test/javascript/distribution/release-bundle.test.mjs \
  test/javascript/distribution/release-attestation.test.mjs \
  test/javascript/distribution/native-authentication.test.mjs
xvfb-run -a npm run test:compatibility

node tooling/docker/scripts/javascript/verify-runtime.mjs development
npm run verify:licenses
