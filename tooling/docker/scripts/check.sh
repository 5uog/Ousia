# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/docker/scripts/dependencies.sh
npm run check
node --test tooling/test/javascript/docker/npm-contract.test.mjs
node --test tooling/test/javascript/distribution/distribution.test.mjs tooling/test/javascript/distribution/update-signature.test.mjs tooling/test/javascript/distribution/release-bundle.test.mjs tooling/test/javascript/distribution/release-attestation.test.mjs tooling/test/javascript/distribution/native-authentication.test.mjs
xvfb-run -a npm run test:compatibility

# Resolve the actual linked objects after the Electron compatibility test has installed its runtime.
electron=$(node -p 'require("electron")')
worker=$(node --input-type=module -e 'import { join } from "node:path"; import { cargoMetadata } from "./tooling/build/src/rust.mjs"; import { distribution } from "./tooling/build/src/distribution/distribution.mjs"; import { WORKER_LAYOUT } from "./tooling/build/config/paths.mjs"; console.log(join(cargoMetadata(["--no-deps"]).target_directory, distribution().rustTarget, "release", WORKER_LAYOUT.compatibilityExecutable));')
bash tooling/docker/scripts/verify-libraries.sh "$electron" "$worker"

find node_modules/@duckdb -type f \( -name '*.node' -o -name '*.so' -o -name '*.so.*' \) -print0 | xargs -0 -r bash tooling/docker/scripts/verify-libraries.sh
npm run verify:licenses
