# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

input=$1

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

for stage in $DOCKER_STAGES; do
  image="$DOCKER_REGISTRY/$owner/ousia-$stage"
  refs=()
  metadata=()

  for target in $DOCKER_TARGETS; do
    directory="$input/docker-digests-$target"
    digest=$(cat "$directory/$stage.digest")
    ref="$image@$digest"
    published=$(docker buildx imagetools inspect --raw "$ref")
    test "$(jq '[.manifests[].digest] | sort' <<< "$published")" = "$(jq '.manifests | sort' "$directory/$stage.json")"
    refs+=("$ref")
    metadata+=("$directory/$stage.json")
  done

  expected=$(jq -s '[.[].manifests[]] | sort' "${metadata[@]}")
  candidate=$(docker buildx imagetools create --dry-run "${refs[@]}")
  test "$(jq '[.manifests[].digest] | sort' <<< "$candidate")" = "$expected"
  docker buildx imagetools create --tag "$image:$tag" "${refs[@]}"
  published=$(docker buildx imagetools inspect --raw "$image:$tag")
  test "$(jq '[.manifests[].digest] | sort' <<< "$published")" = "$expected"
  test "$(gh api "users/$owner/packages/container/ousia-$stage" --jq .visibility)" = private
done
