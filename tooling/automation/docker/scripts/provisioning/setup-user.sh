# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)
. "$source_root/tooling/automation/docker/config/shell/layout.env"

stage=$1
uid=$2
gid=$3
user=${HOME##*/}

test "$uid" -gt 0
test "$gid" -gt 0

case "$stage" in
  common)
    if ! getent group "$gid" >/dev/null; then
      groupadd --gid "$gid" "$user"
    fi

    useradd --uid "$uid" --gid "$gid" --create-home --shell /bin/bash "$user"
    install -d -o "$uid" -g "$gid" \
      "$PWD" "$DOCKER_ARTIFACT_MOUNT" "$HOME/.cache" \
      "$CARGO_HOME" "$npm_config_cache" "$ELECTRON_CACHE" "$ELECTRON_BUILDER_CACHE"
    ;;
  development)
    install -d -o "$uid" -g "$gid" "${DOCKER_DEVELOPMENT_DIRS[@]}"
    ;;
  *) exit 1 ;;
esac
