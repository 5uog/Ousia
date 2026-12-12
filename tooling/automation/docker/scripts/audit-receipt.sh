# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/automation/docker/config/shell/registry.env
. tooling/automation/docker/config/shell/scanner.env

image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
receipt="$image_directory/$DOCKER_IMAGE_RECEIPT"
validated=()
status_files=()

require_clean_images=0
case "${2:-}" in
  '') test "$#" -eq 1 ;;
  --require-clean-images)
    test "$#" -eq 2
    require_clean_images=1
    ;;
  *) exit 1 ;;
esac

for stage in $DOCKER_STAGES; do
  status="$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_STATUS_SUFFIX"
  report="$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_VULNERABILITY_SUFFIX"

  if ! cmp -s <(printf "$DOCKER_AUDIT_STATUS_FORMAT" 0 0) "$status"; then
    if [ "$require_clean_images" -eq 1 ]; then
      printf "$DOCKER_AUDIT_STATUS_FORMAT" 0 0 | diff -u - "$status"
    else
      printf "$DOCKER_AUDIT_STATUS_FORMAT" "$DOCKER_VULNERABILITY_FINDINGS_STATUS" 0 | diff -u - "$status"
    fi
  fi

  test -s "$report"
  validated+=("$image_directory/$stage.tar" "$image_directory/$stage.json" "$status" "$report")
  status_files+=("$status")
done

case "$1" in
  record)
    temporary=$(mktemp "$receipt.XXXXXXXX")
    trap 'rm -f "$temporary"' EXIT

    sha256sum "${validated[@]}" > "$temporary"
    mv "$temporary" "$receipt"
    ;;
  verify)
    sha256sum "${validated[@]}" | diff -u "$receipt" -

    for status in "${status_files[@]}"; do
      printf '%s\n' "$status"
      cat "$status"

      if [ "${GITHUB_ACTIONS:-}" = true ] && cmp -s <(printf "$DOCKER_AUDIT_STATUS_FORMAT" "$DOCKER_VULNERABILITY_FINDINGS_STATUS" 0) "$status"; then
        printf '::warning file=%s::%s\n' "$status" "$(head -n 1 "$status")"
      fi
    done
    ;;
  *) exit 1 ;;
esac
