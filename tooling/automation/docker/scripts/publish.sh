# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

mode=$1

. tooling/automation/docker/config/shell/registry.env
. tooling/automation/docker/config/shell/scanner.env
. tooling/automation/docker/config/shell/host.env

image_directory="$RUNNER_TEMP/$DOCKER_IMAGE_WORK_DIRECTORY"

version=$(jq -er .version package.json)
package=$(jq -er .name package.json)
tag="$version-$GITHUB_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
owner=${GITHUB_REPOSITORY_OWNER,,}

if [ "$mode" = native ]; then
  bash tooling/automation/docker/scripts/audit-receipt.sh verify
fi

verify_visibility() {
  local stage=$1
  local metadata

  metadata=$(GH_TOKEN="${OUSIA_DOCKER_VISIBILITY_TOKEN:-$GH_TOKEN}" gh api "user/packages/container/$package-$stage")
  jq -e --arg owner "$owner" -f "$DOCKER_QUERY_DIRECTORY/registry-visibility.jq" <<< "$metadata" >/dev/null
}

verify_manifest() {
  local reference=$1
  local metadata=$2
  local published actual expected

  published=$(docker buildx imagetools inspect --raw "$reference")
  actual=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" <<< "$published")
  expected=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" "$metadata")
  test "$actual" = "$expected"
}

for stage in $DOCKER_STAGES; do
  verify_visibility "$stage"
done

printf '%s\n' "$GH_TOKEN" | docker login "$DOCKER_REGISTRY" --username "$GITHUB_ACTOR" --password-stdin
trap 'docker logout "$DOCKER_REGISTRY"' EXIT

publish_native() {
  mkdir -p "$RUNNER_TEMP/ousia-digests"

  for stage in $DOCKER_STAGES; do
    archive="$image_directory/$stage.tar"
    metadata="$image_directory/$stage.json"

    test "$(bash tooling/automation/docker/scripts/verify-image.sh "$archive" "$BUILD_ARCHITECTURE")" = "$(cat "$metadata")"
    image="$DOCKER_REGISTRY/$owner/$package-$stage"
    ref="$image:$tag-$BUILD_TARGET"

    digest_file="$RUNNER_TEMP/ousia-digests/$stage.digest"
    skopeo copy --all --preserve-digests --dest-authfile "$HOME/.docker/config.json" --digestfile "$digest_file" "oci-archive:$archive" "docker://$ref"
    digest=$(cat "$digest_file")

    verify_manifest "$image@$digest" "$metadata"
    cp "$metadata" "$RUNNER_TEMP/ousia-digests/$stage.json"
    verify_visibility "$stage"
  done
}

publish_manifest() {
  local input=$1

  for stage in $DOCKER_STAGES; do
    image="$DOCKER_REGISTRY/$owner/$package-$stage"
    refs=()
    metadata=()

    for target in $DOCKER_TARGETS; do
      directory="$input/docker-digests-$target"
      digest=$(cat "$directory/$stage.digest")
      ref="$image@$digest"
      verify_manifest "$ref" "$directory/$stage.json"
      refs+=("$ref")
      metadata+=("$directory/$stage.json")
    done

    expected=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" "${metadata[@]}")
    candidate=$(docker buildx imagetools create --dry-run "${refs[@]}")
    actual=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" <<< "$candidate")
    test "$actual" = "$expected"

    docker buildx imagetools create --tag "$image:$tag" "${refs[@]}"
    published=$(docker buildx imagetools inspect --raw "$image:$tag")
    actual=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" <<< "$published")
    test "$actual" = "$expected"
    verify_visibility "$stage"
  done
}

case "$mode" in
  native)
    test "$#" -eq 1
    publish_native
    ;;
  manifest)
    test "$#" -eq 2
    publish_manifest "$2"
    ;;
  *) exit 1 ;;
esac
