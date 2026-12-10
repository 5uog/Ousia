# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

repository=$PWD
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT

. tooling/docker/config/shell/scanner.env

ln -s "$repository/tooling" "$root/tooling"
cd "$root"
export RUNNER_TEMP="$root/runner"
image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
receipt="$image_directory/$DOCKER_IMAGE_RECEIPT"
mkdir -p "$image_directory" "$DOCKER_AUDIT_DIRECTORY"

for stage in development build; do
  printf '%s\n' "$stage" > "$image_directory/$stage.tar"
  printf '%s\n' '{}' > "$image_directory/$stage.json"
  printf 'vulnerability=0\nsecret=0\n' > "$DOCKER_AUDIT_DIRECTORY/$stage-status.txt"
done

bash tooling/docker/scripts/audit-receipt.sh record
bash tooling/docker/scripts/audit-receipt.sh verify
cp "$receipt" original.sha256

reject() {
  if bash tooling/docker/scripts/audit-receipt.sh "$1" >/dev/null 2>&1; then return 1; fi
}

# A valid digest covering only a subset of the inputs cannot authorize publication.
head -n 1 original.sha256 > "$receipt"
reject verify
cp original.sha256 "$receipt"

printf '%s\n' changed >> "$image_directory/build.tar"
reject verify
printf '%s\n' build > "$image_directory/build.tar"
bash tooling/docker/scripts/audit-receipt.sh verify

printf 'vulnerability=10\nsecret=0\n' > "$DOCKER_AUDIT_DIRECTORY/build-status.txt"
reject record
reject verify
printf 'vulnerability=0\nsecret=1\n' > "$DOCKER_AUDIT_DIRECTORY/build-status.txt"
reject record
reject verify

# Every rejected stage must be reported without issuing new publication evidence.
for stage in development build; do
  printf "$DOCKER_AUDIT_STATUS_FORMAT" "$DOCKER_VULNERABILITY_FINDINGS_STATUS" 0 > "$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_STATUS_SUFFIX"
done

rm "$receipt"

for operation in record verify; do
  if bash tooling/docker/scripts/audit-receipt.sh "$operation" > rejected.log 2>&1; then exit 1; fi

  for stage in development build; do
    grep -Fq "$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_STATUS_SUFFIX" rejected.log
  done

  test ! -e "$receipt"
done
