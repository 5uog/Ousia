# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

if length == 1 and (.[0].RootFS.Layers | type == "array" and length > 0) then
  .[0].RootFS.Layers
else
  empty
end
