# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

cd /workspace

output=$(mktemp -d /artifacts/run-XXXXXXXX)

preserve_outputs() {
  status=$?
  trap - EXIT

  for directory in logs dist build-artifacts; do
    if [ -d "$directory" ]; then
      cp -a "$directory" "$output/" || status=1
    fi
  done

  exit "$status"
}
trap preserve_outputs EXIT

bash tooling/docker/scripts/check.sh
npm run build
xvfb-run -a npm run test:compatibility -- --packaged

executable=$(node --input-type=module -e 'import { distribution } from "./tooling/build/src/distribution/distribution.mjs"; console.log(distribution().executable);')
worker=$(node --input-type=module -e 'import { distribution } from "./tooling/build/src/distribution/distribution.mjs"; console.log(distribution().worker);')
bash tooling/docker/scripts/verify-libraries.sh "$executable" "$worker"

node tooling/build/scripts/release/release-bundle.mjs collect build-artifacts/release-input
