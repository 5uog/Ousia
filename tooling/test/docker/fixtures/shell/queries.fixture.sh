# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

fixtures=tooling/test/docker/fixtures/data
query_fixtures=tooling/test/docker/fixtures/queries

root=/checkout
other_root=/other
scope=primary
other_scope=secondary
compose_kinds=(development build)
declare -A expected_compose_names=(
  [development]=ousia-development-primary
  [build]=ousia-build-primary
)

registry_owner=fixtureowner
other_owner=other
