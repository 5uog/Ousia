/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { win32 } from "node:path";
import { PRODUCT } from "../../../config/app/paths";
import { isRecord } from "../../../config/shared/validation";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { InstallableUpdate, UpdateSystemTool } from "./system";

export type MsiInstallation = Readonly<{
  productCode: string;
  upgradeCode: string;
  context: 2 | 4
}>;

const guid = /^\{[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}$/iu;
const msiQuery = String.raw`
$ErrorActionPreference = 'Stop'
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
    if ($null -eq $row) { throw "Missing MSI property: $name" }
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
  if ($found.Count -ne 1) { throw 'The running executable has no unique MSI registration.' }
  return $found[0]
}
`;
const msiInstall = String.raw`
$registered = Find-MsiInstallation $data
if ($registered.productCode -ine $data.productCode -or $registered.upgradeCode -ine $data.upgradeCode -or $registered.context -ne $data.context) { throw 'The MSI registration changed.' }

$file = [IO.File]::Open($data.path, 'Open', 'Read', 'Read')
try {
  if ((Get-FileHash -InputStream $file -Algorithm SHA256).Hash -ine $data.digest) { throw 'The update digest changed.' }
  $installer = New-Object -ComObject WindowsInstaller.Installer
  $database = Invoke-Msi $installer 'OpenDatabase' 'InvokeMethod' @($data.path, 0)
  if ((Read-MsiProperty $database 'UpgradeCode') -ine $data.upgradeCode -or (Read-MsiProperty $database 'ProductName') -cne $data.name) { throw 'The MSI package identity does not match the installation.' }
  $incoming = Read-MsiProperty $database 'ProductCode'
  $null = [Runtime.InteropServices.Marshal]::FinalReleaseComObject($database)
  $null = [Runtime.InteropServices.Marshal]::FinalReleaseComObject($installer)
  $directory = [IO.Path]::GetDirectoryName($data.executable)
  $arguments = '/i "' + $data.path + '" /quiet /norestart /L*v "' + $data.log + '" APPLICATIONFOLDER="' + $directory + '"'
  if ($data.context -eq 4) { $arguments += ' ALLUSERS=1' }
  else { $arguments += ' ALLUSERS=2 MSIINSTALLPERUSER=1' }
  if ($incoming -ieq $registered.productCode) { $arguments += ' REINSTALL=ALL REINSTALLMODE=vamus' }
  $start = @{ FilePath = $data.msiexec; ArgumentList = $arguments; Wait = $true; PassThru = $true }
  if ($data.context -eq 4) { $start.Verb = 'RunAs' }
  $result = Start-Process @start
  if ($result.ExitCode -ne 0 -and $result.ExitCode -ne 3010) { exit $result.ExitCode }
  if ($data.restart -and $result.ExitCode -eq 0) { Start-Process -FilePath $data.executable }
  exit $result.ExitCode
} finally { $file.Dispose() }
`;

function powerShell(systemRoot: string) {
  if (!win32.isAbsolute(systemRoot)) throw new ApplicationFailure({ id: "error.updates.apply" });
  return win32.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

function command(data: object, script: string): string[] {
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64");
  const source = `$data = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}')))\n${msiQuery}\n${script}`;
  return ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand", Buffer.from(source, "utf16le").toString("base64")];
}

export function installedMsi(executable: string, systemRoot: string, run: UpdateSystemTool): MsiInstallation | null {
  try {
    const value: unknown = JSON.parse(run(powerShell(systemRoot), command({ name: PRODUCT.name, executable }, "Find-MsiInstallation $data | ConvertTo-Json -Compress")));
    if (!isRecord(value) || typeof value.productCode !== "string" || !guid.test(value.productCode) || typeof value.upgradeCode !== "string" || !guid.test(value.upgradeCode) || (value.context !== 2 && value.context !== 4)) return null;
    return { productCode: value.productCode, upgradeCode: value.upgradeCode, context: value.context };
  } catch {
    return null;
  }
}

export function msiLaunchArguments(update: InstallableUpdate, installation: MsiInstallation, executable: string, systemRoot: string, restart: boolean) {
  if (!update.asset.digest) throw new ApplicationFailure({ id: "error.updates.apply" });
  const data = { ...installation, name: PRODUCT.name, executable, path: update.path, digest: update.asset.digest, log: `${update.path}.install.log`, msiexec: win32.join(systemRoot, "System32", "msiexec.exe"), restart };
  return { executable: powerShell(systemRoot), args: command(data, msiInstall) };
}
