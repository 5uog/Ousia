# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

ConvertTo-Json -InputObject @(Get-CimInstance -ClassName Win32_Process | Select-Object Name, ExecutablePath) -Compress
