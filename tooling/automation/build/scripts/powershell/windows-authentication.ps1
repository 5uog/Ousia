# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$paths = ConvertFrom-Json ([Console]::In.ReadToEnd())
$records = foreach ($path in $paths) {
    $signature = Get-AuthenticodeSignature -LiteralPath $path
    [PSCustomObject]@{
        path = $path
        status = $signature.Status.ToString()
        type = $signature.SignatureType.ToString()
        thumbprint = $signature.SignerCertificate.Thumbprint
        timestamp = ($null -ne $signature.TimeStamperCertificate)
    }
}

ConvertTo-Json -InputObject @($records) -Compress
