# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

for executable in "$@"; do
  libraries=$(LC_ALL=C ldd "$executable")
  printf '%s\n%s\n' "$executable" "$libraries"

  if grep -F 'not found' <<< "$libraries"; then exit 1; fi
done
