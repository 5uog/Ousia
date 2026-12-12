# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/automation/docker/config/shell/host.env
. tooling/automation/docker/config/shell/layout.env
. tooling/automation/docker/config/shell/registry.env

. test/docker/fixtures/shell/queries.fixture.sh

compose() {
  local kind=$1 file=$2

  jq -er --arg root "$root" --arg kind "$kind" --arg scope "$scope" \
    --arg workspace_mount "$DOCKER_WORKSPACE_MOUNT" \
    --arg source_mount "$DOCKER_SOURCE_MOUNT" \
    --arg bootstrap_source "$DOCKER_BOOTSTRAP_SOURCE" \
    --arg bootstrap_mount "$DOCKER_BOOTSTRAP_MOUNT" \
    --arg artifact_directory "$DOCKER_BUILD_ARTIFACT_DIRECTORY" \
    --arg artifact_mount "$DOCKER_ARTIFACT_MOUNT" \
    -f "$DOCKER_QUERY_DIRECTORY/compose-contract.jq" "$file"
}

for kind in "${compose_kinds[@]}"; do
  file="$fixtures/compose-$kind.json"
  test "$(compose "$kind" "$file")" = "${expected_compose_names[$kind]}"

  # The identical fixture must be rejected when any expected root or scope differs.
  if root="$other_root" compose "$kind" "$file"; then exit 1; fi
  if scope="$other_scope" compose "$kind" "$file"; then exit 1; fi
done

if compose build "$fixtures/compose-build-writable.json"; then exit 1; fi

for target in $DOCKER_TARGETS; do
  if jq --arg target "$target" -f "$query_fixtures/missing-release.jq" "$fixtures/compose-build.json" | compose build /dev/stdin; then exit 1; fi
  if jq --arg target "$target" -f "$query_fixtures/disabled-release.jq" "$fixtures/compose-build.json" | compose build /dev/stdin; then exit 1; fi
done

if jq -f "$query_fixtures/development-release.jq" "$fixtures/compose-development.json" | compose development /dev/stdin; then exit 1; fi

jq -e --arg owner "$registry_owner" -f "$DOCKER_QUERY_DIRECTORY/registry-visibility.jq" "$fixtures/registry-private.json" >/dev/null
if jq -e --arg owner "$registry_owner" -f "$DOCKER_QUERY_DIRECTORY/registry-visibility.jq" "$fixtures/registry-public.json" >/dev/null; then exit 1; fi
if jq -e --arg owner "$other_owner" -f "$DOCKER_QUERY_DIRECTORY/registry-visibility.jq" "$fixtures/registry-private.json" >/dev/null; then exit 1; fi

actual=$(jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" "$fixtures/manifest-first.json" "$fixtures/manifest-second.json")
test "$actual" = "$(jq -S . "$fixtures/manifest-expected.json")"
if jq -eS -s -f "$DOCKER_QUERY_DIRECTORY/manifest-descriptors.jq" "$fixtures/registry-private.json" >/dev/null; then exit 1; fi

actual=$(jq -ce -f "$DOCKER_QUERY_DIRECTORY/daemon-layers.jq" "$fixtures/daemon-image.json")
test "$actual" = "$(jq -c . "$fixtures/daemon-expected.json")"
if jq -ce -f "$DOCKER_QUERY_DIRECTORY/daemon-layers.jq" "$fixtures/registry-private.json" >/dev/null; then exit 1; fi
