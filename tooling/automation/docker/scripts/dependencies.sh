# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

bash tooling/automation/docker/scripts/verify-toolchain.sh
npm run deps:ci
node tooling/automation/docker/scripts/javascript/fetch-native.mjs
