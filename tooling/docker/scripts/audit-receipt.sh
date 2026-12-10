# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/docker/config/shell/registry.env
. tooling/docker/config/shell/scanner.env

image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
receipt="$image_directory/$DOCKER_IMAGE_RECEIPT"
validated=()
rejected=0

for stage in $DOCKER_STAGES; do
  status="$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_STATUS_SUFFIX"

  if ! printf "$DOCKER_AUDIT_STATUS_FORMAT" 0 0 | diff -u - "$status"; then
    rejected=1
  fi

  validated+=("$image_directory/$stage.tar" "$image_directory/$stage.json" "$status")
done

test "$rejected" -eq 0

case "$1" in
  record)
    temporary=$(mktemp "$receipt.XXXXXXXX")
    trap 'rm -f "$temporary"' EXIT

    sha256sum "${validated[@]}" > "$temporary"
    mv "$temporary" "$receipt"
    ;;
  verify)
    sha256sum "${validated[@]}" | diff -u "$receipt" -
    ;;
  *) exit 1 ;;
esac
