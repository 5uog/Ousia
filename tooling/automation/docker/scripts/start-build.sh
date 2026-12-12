# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

source_repository=$1
workspace=$2

git config --global --add safe.directory "$source_repository"

revision=$(git --git-dir="$source_repository" rev-parse HEAD)
git --git-dir="$source_repository" show "$revision:tooling/automation/docker/scripts/start-build.sh" | cmp -s - "${BASH_SOURCE[0]}"

git clone --no-local "$source_repository" "$workspace"
test "$(git -C "$workspace" rev-parse HEAD)" = "$revision"

cd "$workspace"
exec bash "$workspace/tooling/automation/docker/scripts/build.sh"
