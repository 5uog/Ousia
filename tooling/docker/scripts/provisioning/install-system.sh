# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)
. "$source_root/tooling/docker/config/shell/packages.env"

case "$1" in
  common)
    packages=("${DOCKER_COMMON_PACKAGES[@]}")
    printf '%s\n' "$DOCKER_BACKPORTS_SOURCE" > "$DOCKER_BACKPORTS_SOURCE_FILE"
    ;;
  build) packages=("${DOCKER_BUILD_PACKAGES[@]}") ;;
  *) exit 1 ;;
esac

rm -f /etc/apt/apt.conf.d/docker-clean
apt-get update

if [ "$1" = common ]; then
  apt-get upgrade -y

  # Resolve the curl dependency chain against backports within its own transaction.
  apt-get install -y --no-install-recommends --no-remove -t "$DOCKER_BACKPORTS_SUITE" "${DOCKER_BACKPORTS_CURL_PACKAGES[@]}"
fi

apt-get install -y --no-install-recommends "${packages[@]}"

if [ "$1" = common ]; then
  for package in "${DOCKER_BACKPORTS_CURL_PACKAGES[@]}"; do
    installed_version=$(dpkg-query -W -f='${Version}' "$package")
    dpkg --compare-versions "$installed_version" ge "$DOCKER_BACKPORTS_CURL_MINIMUM"
  done
fi

rm -rf /var/lib/apt/lists/*
