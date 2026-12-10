# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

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

. tooling/docker/config/shell/registry.env
. tooling/docker/config/shell/scanner.env
. tooling/docker/config/shell/host.env

image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"
mkdir -p "$image_directory" "$DOCKER_BUILD_ARTIFACT_DIRECTORY/$BUILD_TARGET"
rm -f "$image_directory/$DOCKER_IMAGE_RECEIPT"

bash tooling/docker/scripts/verify-context.sh
bash tooling/docker/scripts/verify-compose.sh
bash tooling/test/docker/shell/queries.test.sh
node tooling/docker/scripts/javascript/verify-editor.mjs

for archive_test in tooling/test/docker/oci/*.test.py; do
  python3 -E -S -B "$archive_test"
done

audit_directory=$DOCKER_AUDIT_DIRECTORY
mkdir -p "$audit_directory"
audit_failed=0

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
  bash tooling/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE" > "$metadata"

  skopeo copy --override-os linux --override-arch "$BUILD_ARCHITECTURE" "oci-archive:$archive" "docker-daemon:$image"
  docker save "$image" -o "$RUNNER_TEMP/image.tar"
  image_layers=$(docker image inspect "$image" | jq -ce -f "$DOCKER_QUERY_DIRECTORY/daemon-layers.jq")
  bash tooling/docker/scripts/verify-loaded-image.sh "$RUNNER_TEMP/image.tar" "$metadata" "$image_layers"
  cp "$metadata" "$audit_directory/$stage-image.json"

  if docker run --rm \
    -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" \
    "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar \
    --scanners vuln --severity "$DOCKER_VULNERABILITY_SEVERITIES" \
    --exit-code "$DOCKER_AUDIT_REJECTION_STATUS" 2>&1 | tee "$audit_directory/$stage-vulnerabilities.log"; then
    vulnerability_status=0
  else
    vulnerability_status=$?
    audit_failed=1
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

  printf 'vulnerability=%s\nsecret=%s\n' "$vulnerability_status" "$secret_status" > "$audit_directory/$stage-status.txt"
  rm "$RUNNER_TEMP/image.tar"
done

# Do not execute or publish images that failed either security scan.
test "$audit_failed" -eq 0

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
  docker compose exec -T development bash tooling/docker/scripts/write-mount-probe.sh "$probe"
  test "$(cat "$probe/probe")" = "$probe"

  docker compose exec -T development bash tooling/docker/scripts/check.sh
)

docker compose -f "$DOCKER_COMPOSE_BUILD_FILE" run --rm -T --pull never "$BUILD_TARGET"

# Bind the successful validation to the exact archived inputs before publication.
validated=()
for stage in $DOCKER_STAGES; do
  validated+=("$image_directory/$stage.tar" "$image_directory/$stage.json" "$audit_directory/$stage-status.txt")
done
sha256sum "${validated[@]}" > "$image_directory/$DOCKER_IMAGE_RECEIPT"
