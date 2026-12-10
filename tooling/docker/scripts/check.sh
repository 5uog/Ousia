# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/docker/scripts/dependencies.sh
npm run check

node --test tooling/test/javascript/docker/*.test.mjs
node --test \
  tooling/test/javascript/distribution/distribution.test.mjs \
  tooling/test/javascript/distribution/update-signature.test.mjs \
  tooling/test/javascript/distribution/release-bundle.test.mjs \
  tooling/test/javascript/distribution/release-attestation.test.mjs \
  tooling/test/javascript/distribution/native-authentication.test.mjs
xvfb-run -a npm run test:compatibility

node tooling/docker/scripts/javascript/verify-runtime.mjs development
npm run verify:licenses
