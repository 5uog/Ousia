# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

python3 -E -S -B tooling/automation/docker/oci/verify-archive.py saved "$@"
