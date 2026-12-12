# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)
. "$source_root/tooling/automation/docker/config/shell/packages.env"

case "$1" in
  common) packages=("${DOCKER_COMMON_PACKAGES[@]}") ;;
  build) packages=("${DOCKER_BUILD_PACKAGES[@]}") ;;
  *) exit 1 ;;
esac

rm -f /etc/apt/apt.conf.d/docker-clean
apt-get update

if [ "$1" = common ]; then
  apt-get upgrade -y
fi

apt-get install -y --no-install-recommends "${packages[@]}"
rm -rf /var/lib/apt/lists/*
