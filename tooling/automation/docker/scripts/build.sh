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

bash tooling/automation/docker/scripts/check.sh

npm run build
xvfb-run -a npm run test:compatibility -- --packaged

node tooling/automation/docker/scripts/javascript/verify-runtime.mjs packaged
node tooling/automation/docker/scripts/javascript/collect-release.mjs
