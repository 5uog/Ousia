# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

DOCKER_CONTEXT_DENIED_FILES=(
  .env
  tooling/private/secret.pem
  tooling/automation/docker/config/shell/secret.env
  local-data/record.sqlite
)
