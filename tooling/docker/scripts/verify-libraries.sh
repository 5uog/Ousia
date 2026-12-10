# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

for executable in "$@"; do
  libraries=$(LC_ALL=C ldd "$executable")
  display=$(node --input-type=module -e 'import { displayProjectPath } from "./tooling/repository/src/filesystem/paths.mjs"; process.stdout.write(displayProjectPath(process.argv[1]));' "$executable")
  printf '%s\n%s\n' "$display" "$libraries"

  if grep -F 'not found' <<< "$libraries"; then exit 1; fi
done
