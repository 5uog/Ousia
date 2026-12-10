# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

# shellcheck source=tooling/docker/config/registry.env
. tooling/docker/config/registry.env

version=$(node -p 'require("./package.json").version')
tag="$version-$GITHUB_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
owner=${GITHUB_REPOSITORY_OWNER,,}

for stage in $DOCKER_STAGES; do
  test "$(gh api "users/$owner/packages/container/ousia-$stage" --jq .visibility)" = private
done

printf '%s' "$GH_TOKEN" | docker login "$DOCKER_REGISTRY" --username "$GITHUB_ACTOR" --password-stdin
trap 'docker logout "$DOCKER_REGISTRY"' EXIT

mkdir -p "$RUNNER_TEMP/ousia-digests"
for stage in $DOCKER_STAGES; do
  archive="$RUNNER_TEMP/ousia-images/$stage.tar"
  metadata="$RUNNER_TEMP/ousia-images/$stage.json"
  test "$(bash tooling/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE")" = "$(cat "$metadata")"
  image="$DOCKER_REGISTRY/$owner/ousia-$stage"
  ref="$image:$tag-$BUILD_TARGET"

  digest_file="$RUNNER_TEMP/ousia-digests/$stage.digest"
  skopeo copy --all --preserve-digests --dest-authfile "$HOME/.docker/config.json" --digestfile "$digest_file" "oci-archive:$archive" "docker://$ref"
  digest=$(cat "$digest_file")
  published=$(docker buildx imagetools inspect --raw "$image@$digest")
  test "$(jq '[.manifests[].digest] | sort' <<< "$published")" = "$(jq '.manifests | sort' "$metadata")"
  cp "$metadata" "$RUNNER_TEMP/ousia-digests/$stage.json"
  test "$(gh api "users/$owner/packages/container/ousia-$stage" --jq .visibility)" = private
done
