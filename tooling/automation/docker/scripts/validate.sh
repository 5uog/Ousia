# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/automation/docker/config/shell/registry.env
. tooling/automation/docker/config/shell/scanner.env
. tooling/automation/docker/config/shell/host.env

image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
audit_directory=$DOCKER_AUDIT_DIRECTORY
mkdir -p "$image_directory" "$audit_directory" "$DOCKER_BUILD_ARTIFACT_DIRECTORY/$BUILD_TARGET"
rm -f "$image_directory/$DOCKER_IMAGE_RECEIPT"

require_clean_images=0
case "${1:-}" in
  '') test "$#" -eq 0 ;;
  --require-clean-images)
    test "$#" -eq 1
    require_clean_images=1
    ;;
  *) exit 1 ;;
esac

OUSIA_DOCKER_UID=$(id -u)
OUSIA_DOCKER_GID=$(id -g)
export OUSIA_DOCKER_UID OUSIA_DOCKER_GID

case "$BUILD_ARCHITECTURE" in
  amd64) test "$(uname -m)" = x86_64 ;;
  arm64) test "$(uname -m)" = aarch64 ;;
  *) exit 1 ;;
esac

sudo apt-get update
sudo apt-get install -y --no-install-recommends skopeo
docker buildx create --driver docker-container --use

bash tooling/automation/docker/scripts/verify-context.sh
bash tooling/automation/docker/scripts/verify-compose.sh
bash test/docker/shell/queries.test.sh
bash test/docker/shell/audit-receipt.test.sh
bash test/docker/shell/audit.test.sh
node tooling/automation/docker/scripts/javascript/verify-editor.mjs

for archive_test in test/docker/oci/*.test.py; do
  python3 -E -S -B "$archive_test"
done

audit_failed=0
vulnerabilities_found=0

for stage in $DOCKER_STAGES; do
  if [ "$stage" = development ]; then
    image="$OUSIA_DOCKER_DEVELOPMENT_IMAGE"
  else
    image="$OUSIA_DOCKER_BUILD_IMAGE:$BUILD_TARGET"
  fi

  archive="$image_directory/$stage.tar"
  metadata="$image_directory/$stage.json"

  docker buildx build \
    --platform "linux/$BUILD_ARCHITECTURE" \
    --target "$stage" \
    --build-arg "USER_UID=$OUSIA_DOCKER_UID" \
    --build-arg "USER_GID=$OUSIA_DOCKER_GID" \
    --tag "$image" \
    --output "type=oci,dest=$archive" \
    --provenance=mode=min --sbom=true .
  bash tooling/automation/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE" > "$metadata"

  skopeo copy --override-os linux --override-arch "$BUILD_ARCHITECTURE" "oci-archive:$archive" "docker-daemon:$image"
  docker save "$image" -o "$RUNNER_TEMP/image.tar"
  image_layers=$(docker image inspect "$image" | jq -ce -f "$DOCKER_QUERY_DIRECTORY/daemon-layers.jq")
  bash tooling/automation/docker/scripts/verify-loaded-image.sh "$RUNNER_TEMP/image.tar" "$metadata" "$image_layers"
  cp "$metadata" "$audit_directory/$stage-image.json"

  if docker run --rm \
    -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" \
    "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar \
    --scanners vuln --severity "$DOCKER_VULNERABILITY_SEVERITIES" \
    --exit-code "$DOCKER_VULNERABILITY_FINDINGS_STATUS" 2>&1 | tee "$audit_directory/$stage$DOCKER_AUDIT_VULNERABILITY_SUFFIX"; then
    vulnerability_status=0
  else
    scan_status=("${PIPESTATUS[@]}")
    vulnerability_status=${scan_status[0]}
    test "${scan_status[1]}" -eq 0

    if [ "$vulnerability_status" -eq "$DOCKER_VULNERABILITY_FINDINGS_STATUS" ]; then
      vulnerabilities_found=1
    else
      audit_failed=1
    fi
  fi

  # Keep secret findings inside the disposable scanner container.
  if docker run --rm \
    -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" \
    "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar \
    --scanners secret --exit-code "$DOCKER_AUDIT_REJECTION_STATUS" \
    --format json --output /tmp/secret-audit.json; then
    secret_status=0
  else
    secret_status=$?
    audit_failed=1
  fi

  printf "$DOCKER_AUDIT_STATUS_FORMAT" "$vulnerability_status" "$secret_status" > "$audit_directory/$stage$DOCKER_AUDIT_STATUS_SUFFIX"
  rm "$RUNNER_TEMP/image.tar"
done

# Require completed scans and reject secret findings before executing either image.
test "$audit_failed" -eq 0
if [ "$require_clean_images" -eq 1 ]; then
  test "$vulnerabilities_found" -eq 0
fi

# Exercise the default development startup instead of overriding the service command.
(
  mkdir -p logs
  probe=$(mktemp -d logs/docker-mount-XXXXXXXX)

  cleanup() {
    local status=$? diagnostics_status=0 shutdown_status=0

    docker compose logs --no-color development > "$audit_directory/development-startup.log" 2>&1 || diagnostics_status=$?
    docker compose down || shutdown_status=$?
    rm -rf "$probe"

    if [ "$status" -ne 0 ]; then
      return "$status"
    fi

    test "$diagnostics_status" -eq 0
    test "$shutdown_status" -eq 0
  }
  trap cleanup EXIT

  docker compose up -d --no-build --pull never development
  docker compose exec -T development bash tooling/automation/docker/scripts/write-mount-probe.sh "$probe"
  test "$(cat "$probe/probe")" = "$probe"

  docker compose exec -T development bash tooling/automation/docker/scripts/check.sh
)

docker compose -f "$DOCKER_COMPOSE_BUILD_FILE" run --rm -T --pull never "$BUILD_TARGET"

# Bind the completed audit and functional validation to the exact image archives.
bash tooling/automation/docker/scripts/audit-receipt.sh record
