# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

if length > 0 and all(.[]; (.manifests | type == "array" and length > 0)) then
  [.[].manifests[]] | sort_by(.digest)
else
  empty
end
