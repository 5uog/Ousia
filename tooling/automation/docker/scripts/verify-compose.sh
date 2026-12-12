# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

. tooling/automation/docker/config/shell/host.env
. tooling/automation/docker/config/shell/layout.env

# Validate both resolved build contexts and scope-specific volume identities.
verify_scope() {
  local file=$1 kind=$2 scope=$3 configuration

  configuration=$(env -u COMPOSE_PROJECT_NAME OUSIA_DOCKER_CACHE_SCOPE="$scope" docker compose -f "$file" config --format json)
  jq -er \
    --arg root "$PWD" --arg kind "$kind" --arg scope "$scope" \
    --arg workspace_mount "$DOCKER_WORKSPACE_MOUNT" \
    --arg source_mount "$DOCKER_SOURCE_MOUNT" \
    --arg bootstrap_source "$DOCKER_BOOTSTRAP_SOURCE" \
    --arg bootstrap_mount "$DOCKER_BOOTSTRAP_MOUNT" \
    --arg artifact_directory "$DOCKER_BUILD_ARTIFACT_DIRECTORY" \
    --arg artifact_mount "$DOCKER_ARTIFACT_MOUNT" \
    -f "$DOCKER_QUERY_DIRECTORY/compose-contract.jq" <<< "$configuration"
}

verify_compose() {
  local file=$1 kind=$2 scope project
  local projects=()

  docker compose -f "$file" config --quiet

  for scope in "${DOCKER_VALIDATION_SCOPES[@]}"; do
    project=$(verify_scope "$file" "$kind" "$scope")
    projects+=("$project")
  done

  test "$(printf '%s\n' "${projects[@]}" | LC_ALL=C sort -u | wc -l)" -eq "${#DOCKER_VALIDATION_SCOPES[@]}"
}

verify_compose "$DOCKER_COMPOSE_DEVELOPMENT_FILE" development
verify_compose "$DOCKER_COMPOSE_BUILD_FILE" build
