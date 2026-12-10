# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

OUSIA_DOCKER_UID=$(id -u)
OUSIA_DOCKER_GID=$(id -g)
export OUSIA_DOCKER_UID OUSIA_DOCKER_GID
sudo apt-get update
sudo apt-get install -y --no-install-recommends skopeo
docker buildx create --driver docker-container --use
mkdir -p "$RUNNER_TEMP/ousia-images" "build-artifacts/docker/$BUILD_TARGET"

docker compose config --quiet
docker compose -f docker-compose.build.yml config --quiet
node --input-type=module -e 'import assert from "node:assert/strict"; import {readFileSync} from "node:fs"; const read = path => JSON.parse(readFileSync(path)); assert.deepEqual(read(".devcontainer/devcontainer.json").customizations.vscode.extensions, read(".vscode/extensions.json").recommendations);'

. tooling/docker/config/scanner.env

for stage in development build; do
  if [ "$stage" = development ]; then image="$OUSIA_DOCKER_DEVELOPMENT_IMAGE"; else image="$OUSIA_DOCKER_BUILD_IMAGE:$BUILD_TARGET"; fi
  archive="$RUNNER_TEMP/ousia-images/$stage.tar"
  metadata="$RUNNER_TEMP/ousia-images/$stage.json"
  docker buildx build --platform "linux/$BUILD_ARCHITECTURE" --target "$stage" --build-arg "USER_UID=$OUSIA_DOCKER_UID" --build-arg "USER_GID=$OUSIA_DOCKER_GID" --tag "$image" --output "type=oci,dest=$archive" --provenance=mode=min --sbom=true .
  bash tooling/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE" > "$metadata"
  skopeo copy --override-os linux --override-arch "$BUILD_ARCHITECTURE" "oci-archive:$archive" "docker-daemon:$image"
  test "$(docker image inspect --format '{{.Id}}' "$image")" = "$(jq -r .config "$metadata")"
  docker save "$image" -o "$RUNNER_TEMP/image.tar"
  docker run --rm -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar --scanners vuln --severity HIGH,CRITICAL --exit-code 1
  docker run --rm -v "$RUNNER_TEMP/image.tar:/scan/image.tar:ro" "$DOCKER_IMAGE_SCANNER" image --input /scan/image.tar --scanners secret --exit-code 1 --format json --output /tmp/secret-audit.json
  rm "$RUNNER_TEMP/image.tar"
done

docker compose run --rm -T --pull never development bash tooling/docker/scripts/check.sh
docker compose -f docker-compose.build.yml run --rm -T --pull never "$BUILD_TARGET"
