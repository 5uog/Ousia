# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/automation/docker/scripts/dependencies.sh
npm run check

node --test test/docker/*.test.mjs
node --test \
  test/distribution/distribution.test.mjs \
  test/distribution/update-signature.test.mjs \
  test/distribution/release-bundle.test.mjs \
  test/distribution/release-attestation.test.mjs \
  test/distribution/native-authentication.test.mjs
xvfb-run -a npm run test:compatibility

node tooling/automation/docker/scripts/javascript/verify-runtime.mjs development
npm run verify:licenses
