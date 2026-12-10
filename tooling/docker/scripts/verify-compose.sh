# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

# Use distinct scopes to check Compose's actual resolved project and volume identities.
verify_scope() {
  local file=$1 scope=$2 configuration project key name

  configuration=$(env -u COMPOSE_PROJECT_NAME OUSIA_DOCKER_CACHE_SCOPE="$scope" docker compose -f "$file" config --format json)
  project=$(jq -er .name <<< "$configuration")
  test "${project##*-}" = "$scope"

  local volumes
  volumes=$(jq -er '.volumes | to_entries[] | [.key, .value.name] | @tsv' <<< "$configuration")
  while IFS=$'\t' read -r key name; do
    test "$name" = "${project}_${key}"
  done <<< "$volumes"

  printf '%s\n' "$project"
}

for file in docker-compose.yml docker-compose.build.yml; do
  docker compose -f "$file" config --quiet
  first=$(verify_scope "$file" primary)
  second=$(verify_scope "$file" secondary)
  test "$first" != "$second"
done
