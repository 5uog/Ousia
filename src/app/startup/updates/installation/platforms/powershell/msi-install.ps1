# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

$registered = Find-MsiInstallation $data
if ($registered.productCode -ine $data.productCode -or $registered.upgradeCode -ine $data.upgradeCode -or $registered.context -ne $data.context) { throw $data.diagnostics.registrationChanged }

$file = [IO.File]::Open($data.path, 'Open', 'Read', 'Read')
try {
  if ((Get-FileHash -InputStream $file -Algorithm SHA256).Hash -ine $data.digest) { throw $data.diagnostics.digest }

  $installer = New-Object -ComObject WindowsInstaller.Installer
  $database = Invoke-Msi $installer 'OpenDatabase' 'InvokeMethod' @($data.path, 0)
  if ((Read-MsiProperty $database 'UpgradeCode') -ine $data.upgradeCode -or (Read-MsiProperty $database 'ProductName') -cne $data.name) { throw $data.diagnostics.identity }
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
