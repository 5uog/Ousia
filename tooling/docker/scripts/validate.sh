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

mkdir -p "$RUNNER_TEMP/ousia-images" "build-artifacts/docker/$BUILD_TARGET"

# Exercise the actual context filter against harmless files, including siblings of an allowed input.
context=$(mktemp -d "$RUNNER_TEMP/ousia-context-XXXXXXXX")
(
  trap 'rm -rf "$context"' EXIT
  mkdir -p "$context/input/tooling/docker/config" "$context/input/tooling/docker/scripts" "$context/input/tooling/private" "$context/input/local-data"
  cp .dockerignore "$context/input/"
  for file in .nvmrc package.json rust-toolchain.toml tooling/docker/config/downloads.env tooling/docker/scripts/refresh-npm-tar.sh; do
    cp "$file" "$context/input/$file"
  done
  touch "$context/input/.env" "$context/input/tooling/private/secret.pem" "$context/input/tooling/docker/config/secret.env" "$context/input/local-data/record.sqlite"

  printf 'FROM scratch\nCOPY . /\n' | docker buildx build --file - --output "type=local,dest=$context/output" "$context/input"
  find "$context/output" -type f -printf '%P\n' | sort > "$context/actual"
  printf '%s\n' .nvmrc package.json rust-toolchain.toml tooling/docker/config/downloads.env tooling/docker/scripts/refresh-npm-tar.sh | sort > "$context/expected"
  diff -u "$context/expected" "$context/actual"
)

docker compose config --quiet
docker compose -f docker-compose.build.yml config --quiet
node --input-type=module -e 'import assert from "node:assert/strict"; import {readFileSync} from "node:fs"; const read = path => JSON.parse(readFileSync(path)); assert.deepEqual(read(".devcontainer/devcontainer.json").customizations.vscode.extensions, read(".vscode/extensions.json").recommendations);'

. tooling/docker/config/scanner.env

audit_directory=logs/docker-validation
mkdir -p "$audit_directory"
audit_failed=0

for stage in development build; do
  if [ "$stage" = development ]; then image="$OUSIA_DOCKER_DEVELOPMENT_IMAGE"; else image="$OUSIA_DOCKER_BUILD_IMAGE:$BUILD_TARGET"; fi
  archive="$RUNNER_TEMP/ousia-images/$stage.tar"
  metadata="$RUNNER_TEMP/ousia-images/$stage.json"
  docker buildx build --platform "linux/$BUILD_ARCHITECTURE" --target "$stage" --build-arg "USER_UID=$OUSIA_DOCKER_UID" --build-arg "USER_GID=$OUSIA_DOCKER_GID" --tag "$image" --output "type=oci,dest=$archive" --provenance=mode=min --sbom=true .
  bash tooling/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE" > "$metadata"
  skopeo copy --override-os linux --override-arch "$BUILD_ARCHITECTURE" "oci-archive:$archive" "docker-daemon:$image"
  docker save "$image" -o "$RUNNER_TEMP/image.tar"
  image_layers=$(docker image inspect --format '{{json .RootFS.Layers}}' "$image")
  bash tooling/docker/scripts/verify-loaded-image.sh "$RUNNER_TEMP/image.tar" "$metadata" "$image_layers"
  cp "$metadata" "$audit_directory/$stage-image.json"
  if docker run --rm -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar --scanners vuln --severity HIGH,CRITICAL --exit-code 1 2>&1 | tee "$audit_directory/$stage-vulnerabilities.log"; then
    vulnerability_status=0
  else
    vulnerability_status=$?
    audit_failed=1
  fi

  # Keep secret findings inside the disposable scanner container.
  if docker run --rm -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar --scanners secret --exit-code 1 --format json --output /tmp/secret-audit.json; then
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

# Verify that the development container can write diagnostics into the host checkout.
(
  mkdir -p logs
  probe=$(mktemp -d logs/docker-mount-XXXXXXXX)
  trap 'rm -rf "$probe"' EXIT

  docker compose run --rm -T --pull never development bash -c 'printf "%s\n" "$1" > "$1/probe"' bash "$probe"
  test "$(cat "$probe/probe")" = "$probe"
)

docker compose run --rm -T --pull never development bash tooling/docker/scripts/check.sh
docker compose -f docker-compose.build.yml run --rm -T --pull never "$BUILD_TARGET"
