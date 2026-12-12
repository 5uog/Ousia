# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

repository=$PWD
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT

. tooling/automation/docker/config/shell/scanner.env
. test/docker/fixtures/shell/audit-receipt.fixture.sh

ln -s "$repository/tooling" "$root/tooling"
cd "$root"
export RUNNER_TEMP="$root/runner"
image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
receipt="$image_directory/$DOCKER_IMAGE_RECEIPT"
mkdir -p "$image_directory" "$DOCKER_AUDIT_DIRECTORY"

for stage in "${RECEIPT_STAGES[@]}"; do
  printf '%s\n' "$stage" > "$image_directory/$stage.tar"
  printf '%s\n' "$RECEIPT_IMAGE_METADATA" > "$image_directory/$stage.json"
  printf '%s\n' "$RECEIPT_CLEAN_STATUS" > "$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_STATUS_SUFFIX"
  printf '%s\n' "$stage" > "$DOCKER_AUDIT_DIRECTORY/$stage$DOCKER_AUDIT_VULNERABILITY_SUFFIX"
done

bash tooling/automation/docker/scripts/audit-receipt.sh record
bash tooling/automation/docker/scripts/audit-receipt.sh verify
cp "$receipt" "$RECEIPT_SAVED_DIGEST"

reject() {
  if bash tooling/automation/docker/scripts/audit-receipt.sh "$@" >/dev/null 2>&1; then return 1; fi
}

# A valid digest covering only a subset of the inputs cannot authorize publication.
head -n "$RECEIPT_PARTIAL_DIGEST_LINES" "$RECEIPT_SAVED_DIGEST" > "$receipt"
reject verify
cp "$RECEIPT_SAVED_DIGEST" "$receipt"

printf '%s\n' "$RECEIPT_TAMPER_CONTENT" >> "$image_directory/$RECEIPT_TAMPERED_STAGE.tar"
reject verify
printf '%s\n' "$RECEIPT_TAMPERED_STAGE" > "$image_directory/$RECEIPT_TAMPERED_STAGE.tar"
bash tooling/automation/docker/scripts/audit-receipt.sh verify

report="$DOCKER_AUDIT_DIRECTORY/$RECEIPT_TAMPERED_STAGE$DOCKER_AUDIT_VULNERABILITY_SUFFIX"
printf '%s\n' "$RECEIPT_TAMPER_CONTENT" >> "$report"
reject verify
printf '%s\n' "$RECEIPT_TAMPERED_STAGE" > "$report"
bash tooling/automation/docker/scripts/audit-receipt.sh verify

printf '%s\n' "$RECEIPT_FINDINGS_STATUS" > "$DOCKER_AUDIT_DIRECTORY/$RECEIPT_TAMPERED_STAGE$DOCKER_AUDIT_STATUS_SUFFIX"
reject verify
bash tooling/automation/docker/scripts/audit-receipt.sh record
bash tooling/automation/docker/scripts/audit-receipt.sh verify
GITHUB_ACTIONS=true bash tooling/automation/docker/scripts/audit-receipt.sh verify > "$RECEIPT_VERIFICATION_LOG"
grep -Fx "::warning file=$DOCKER_AUDIT_DIRECTORY/$RECEIPT_TAMPERED_STAGE$DOCKER_AUDIT_STATUS_SUFFIX::$RECEIPT_WARNING" "$RECEIPT_VERIFICATION_LOG"
reject verify --require-clean-images
reject record --require-clean-images

rm "$report"
reject record
reject verify
printf '%s\n' "$RECEIPT_TAMPERED_STAGE" > "$report"
bash tooling/automation/docker/scripts/audit-receipt.sh verify

printf '%s\n' "$RECEIPT_SCANNER_ERROR_STATUS" > "$DOCKER_AUDIT_DIRECTORY/$RECEIPT_TAMPERED_STAGE$DOCKER_AUDIT_STATUS_SUFFIX"
reject record
reject verify
printf '%s\n' "$RECEIPT_SECRET_FINDINGS_STATUS" > "$DOCKER_AUDIT_DIRECTORY/$RECEIPT_TAMPERED_STAGE$DOCKER_AUDIT_STATUS_SUFFIX"
reject record
reject verify
