# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

param([string]$Payload)

$ErrorActionPreference = 'Stop'
$data = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Payload)))

function Invoke-Msi($target, $name, $flags, $arguments) {
  return ,($target.GetType().InvokeMember($name, $flags, $null, $target, $arguments))
}

function Read-MsiProperty($database, $name) {
  $q = [char]96
  $sql = 'SELECT {0}Value{0} FROM {0}Property{0} WHERE {0}Property{0} = ''{1}''' -f $q, $name
  $view = Invoke-Msi $database 'OpenView' 'InvokeMethod' @($sql)

  try {
    $null = Invoke-Msi $view 'Execute' 'InvokeMethod' @()
    $row = Invoke-Msi $view 'Fetch' 'InvokeMethod' @()
    if ($null -eq $row) { throw "$($data.diagnostics.property) $name" }
    return (Invoke-Msi $row 'StringData' 'GetProperty' @(1))
  } finally { $null = Invoke-Msi $view 'Close' 'InvokeMethod' @() }
}

function Find-MsiInstallation($data) {
  $installer = New-Object -ComObject WindowsInstaller.Installer
  $products = Invoke-Msi $installer 'ProductsEx' 'GetProperty' @('', '', 7)
  $found = @()

  foreach ($product in $products) {
    try {
      $name = Invoke-Msi $product 'InstallProperty' 'InvokeMethod' @('InstalledProductName')
      if ($name -cne $data.name) { continue }

      $code = Invoke-Msi $product 'ProductCode' 'GetProperty' @()
      $context = Invoke-Msi $product 'Context' 'GetProperty' @()
      $location = $null
      try { $location = Invoke-Msi $product 'InstallProperty' 'InvokeMethod' @('InstallLocation') } catch {}

      $cached = Invoke-Msi $product 'InstallProperty' 'InvokeMethod' @('LocalPackage')
      $database = Invoke-Msi $installer 'OpenDatabase' 'InvokeMethod' @($cached, 0)
      $upgrade = Read-MsiProperty $database 'UpgradeCode'

      $q = [char]96
      $sql = 'SELECT {0}File{0}.{0}FileName{0}, {0}Component{0}.{0}ComponentId{0} FROM {0}File{0}, {0}Component{0} WHERE {0}File{0}.{0}Component_{0} = {0}Component{0}.{0}Component{0}' -f $q
      $view = Invoke-Msi $database 'OpenView' 'InvokeMethod' @($sql)

      try {
        $null = Invoke-Msi $view 'Execute' 'InvokeMethod' @()
        while ($null -ne ($row = Invoke-Msi $view 'Fetch' 'InvokeMethod' @())) {
          $file = Invoke-Msi $row 'StringData' 'GetProperty' @(1)
          if (($file -split '\|')[-1] -ine [IO.Path]::GetFileName($data.executable)) { continue }

          $component = Invoke-Msi $row 'StringData' 'GetProperty' @(2)
          $path = $null
          try { $path = Invoke-Msi $installer 'ComponentPath' 'GetProperty' @($code, $component) } catch {}

          $locationMatches = $location -and [IO.Path]::GetFullPath([IO.Path]::Combine($location, [IO.Path]::GetFileName($data.executable))) -ieq [IO.Path]::GetFullPath($data.executable)
          if ($locationMatches -or ($path -and $path -notmatch '^[0-9]{2}:' -and [IO.Path]::GetFullPath($path) -ieq [IO.Path]::GetFullPath($data.executable))) {
            $found += @{ productCode = $code; upgradeCode = $upgrade; context = $context }
            break
          }
        }
      } finally { $null = Invoke-Msi $view 'Close' 'InvokeMethod' @() }
    } catch { continue }
  }

  if ($found.Count -ne 1) { throw $data.diagnostics.registration }
  return $found[0]
}
