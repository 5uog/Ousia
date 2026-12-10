# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

set -euo pipefail

archive=$1
metadata=$2
image_layers=$3

manifest=$(tar -xOf "$archive" manifest.json)
config_path=$(jq -er 'if length == 1 then .[0].Config else empty end' <<< "$manifest")
config_digest=$(tar -xOf "$archive" "$config_path" | sha256sum)
config_digest="sha256:${config_digest%% *}"

# Docker's image ID can denote a manifest or index rather than the configuration.
diff -u --label 'OCI configuration digest' --label 'Saved Docker configuration digest' \
  <(jq -r .config "$metadata") <(printf '%s\n' "$config_digest")

expected_layers=$(tar -xOf "$archive" "$config_path" | jq -c .rootfs.diff_ids)
diff -u --label 'Verified root filesystem layers' --label 'Loaded root filesystem layers' \
  <(printf '%s\n' "$expected_layers") <(jq -c . <<< "$image_layers")
