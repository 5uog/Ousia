# SPDX-FileCopyrightText: 2026 Kento Konishi
# SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
param(
  [string]$Handle, [string]$Edge, [string]$Ready, [string]$Go, [string]$Stop,
  [string]$Output, [int]$Duration, [int]$Interval, [int]$Amplitude, [int]$Step,
  [int]$Scan, [int]$Settle, [int]$Timeout
)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class OusiaDrag {
  [StructLayout(LayoutKind.Sequential)] public struct Point { public int X, Y; public Point(int x, int y) { X=x; Y=y; } }
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct Mouse { public int X,Y; public uint Data, Flags, Time; public UIntPtr Extra; }
  [StructLayout(LayoutKind.Sequential)] public struct Input { public uint Type; public Mouse Mouse; }
  [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll", SetLastError=true)] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Point point);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
  [DllImport("user32.dll", SetLastError=true)] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll", SetLastError=true)] public static extern bool GetCursorPos(out Point point);
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
  [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint message, UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);
  [DllImport("user32.dll", SetLastError=true)] static extern uint SendInput(uint count, Input[] input, int size);
  const uint Root=2, HitTest=0x84, AbortIfHung=2, LeftDown=2, LeftUp=4;
  const int LeftButton=1, PerMonitorV2=-4;
  public static bool DpiAware() { return SetThreadDpiAwarenessContext(new IntPtr(PerMonitorV2)) != IntPtr.Zero; }
  public static bool OwnsPoint(IntPtr hwnd, int x, int y) { return GetAncestor(WindowFromPoint(new Point(x,y)),Root)==hwnd; }
  public static int Hit(IntPtr hwnd, int x, int y, uint timeout) {
    UIntPtr result;
    int packed = unchecked((int)(((uint)y & 0xffff) << 16 | ((uint)x & 0xffff)));
    return SendMessageTimeout(hwnd,HitTest,UIntPtr.Zero,new IntPtr(packed),AbortIfHung,timeout,out result)==IntPtr.Zero ? -1 : unchecked((int)result.ToUInt64());
  }
  public static bool ButtonHeld() { return (GetAsyncKeyState(LeftButton) & 0x8000)!=0; }
  public static bool Button(bool down) {
    Input input = new Input(); input.Mouse.Flags=down?LeftDown:LeftUp;
    return SendInput(1,new Input[]{input},Marshal.SizeOf(typeof(Input)))==1;
  }
}
'@
$hwnd = [IntPtr]::new([Int64]::Parse($Handle))
$hitCodes = @{ left=10; right=11; top=12; 'top-left'=13; 'top-right'=14; bottom=15; 'bottom-left'=16; 'bottom-right'=17 }
$clock = [Diagnostics.Stopwatch]::StartNew()
$records = [Collections.Generic.List[object]]::new()
$original = New-Object OusiaDrag+Point
$held = $false
$cursorSaved = $false
$reason = 'failed'
$errorDetail = $null
$anchor = $null
function Write-Record($path, $value) {
  $temporary = "$path.tmp"
  [IO.File]::WriteAllText($temporary, ($value | ConvertTo-Json -Depth 8 -Compress), [Text.UTF8Encoding]::new($false))
  [IO.File]::Move($temporary, $path)
}
function Bounds {
  $rect = New-Object OusiaDrag+Rect
  if (-not [OusiaDrag]::GetWindowRect($hwnd, [ref]$rect)) { throw [ComponentModel.Win32Exception]::new() }
  return $rect
}
try {
  if (-not [OusiaDrag]::DpiAware() -or -not [OusiaDrag]::IsWindow($hwnd) -or -not $hitCodes.ContainsKey($Edge)) { throw [InvalidOperationException]::new('native-window-contract') }
  $rect = Bounds
  $horizontal = if ($Edge.Contains('left')) { -1 } elseif ($Edge.Contains('right')) { 1 } else { 0 }
  $vertical = if ($Edge.Contains('top')) { -1 } elseif ($Edge.Contains('bottom')) { 1 } else { 0 }
  $x = if ($horizontal -lt 0) { $rect.Left } elseif ($horizontal -gt 0) { $rect.Right-1 } else { [int](($rect.Left+$rect.Right)/2) }
  $y = if ($vertical -lt 0) { $rect.Top } elseif ($vertical -gt 0) { $rect.Bottom-1 } else { [int](($rect.Top+$rect.Bottom)/2) }
  $xs = if ($horizontal -eq 0) { @(0) } else { @(0..$Scan) }
  $ys = if ($vertical -eq 0) { @(0) } else { @(0..$Scan) }
  $anchor = $null
  foreach ($dy in $ys) {
    foreach ($dx in $xs) {
      $px = $x-$horizontal*$dx; $py = $y-$vertical*$dy
      if ([OusiaDrag]::OwnsPoint($hwnd,$px,$py) -and [OusiaDrag]::Hit($hwnd,$px,$py,[uint32]$Interval) -eq $hitCodes[$Edge]) {
        $anchor = @{ x=$px; y=$py; hit=$hitCodes[$Edge] }; break
      }
    }
    if ($null -ne $anchor) { break }
  }
  if ($null -eq $anchor) { throw [InvalidOperationException]::new('native-resize-hit-test') }
  Write-Record $Ready @{ state='ready'; edge=$Edge; anchor=$anchor; bounds=$rect; qpc=[Diagnostics.Stopwatch]::GetTimestamp().ToString(); frequency=[Diagnostics.Stopwatch]::Frequency.ToString() }
  $clock.Restart()
  while (-not [IO.File]::Exists($Go)) {
    if ([IO.File]::Exists($Stop)) { $reason='cancelled'; return }
    if ($clock.ElapsedMilliseconds -ge $Timeout) { throw [TimeoutException]::new('native-resize-start') }
    Start-Sleep -Milliseconds $Interval
  }
  if ([OusiaDrag]::GetForegroundWindow() -ne $hwnd -or -not [OusiaDrag]::OwnsPoint($hwnd,$anchor.x,$anchor.y) -or [OusiaDrag]::ButtonHeld()) { throw [InvalidOperationException]::new('native-resize-foreground-or-button') }
  $cursorSaved = [OusiaDrag]::GetCursorPos([ref]$original)
  if (-not [OusiaDrag]::SetCursorPos($anchor.x,$anchor.y)) { throw [ComponentModel.Win32Exception]::new() }
  if (-not [OusiaDrag]::Button($true)) { throw [ComponentModel.Win32Exception]::new() }
  $held = $true
  Start-Sleep -Milliseconds $Settle
  $clock.Restart()
  $offset = 0; $direction = 1
  while ($clock.ElapsedMilliseconds -lt $Duration -and -not [IO.File]::Exists($Stop)) {
    if ([OusiaDrag]::GetForegroundWindow() -ne $hwnd -or -not [OusiaDrag]::IsWindow($hwnd) -or -not [OusiaDrag]::ButtonHeld()) { throw [InvalidOperationException]::new('native-resize-interrupted') }
    $offset += $direction*$Step
    if ($offset -ge $Amplitude -or $offset -le -$Amplitude) { $direction = -$direction }
    $px = $anchor.x+$horizontal*$offset; $py = $anchor.y+$vertical*$offset
    if (-not [OusiaDrag]::SetCursorPos($px,$py)) { throw [ComponentModel.Win32Exception]::new() }
    $records.Add(@{ qpc=[Diagnostics.Stopwatch]::GetTimestamp().ToString(); x=$px; y=$py; bounds=(Bounds) })
    Start-Sleep -Milliseconds $Interval
  }
  $reason = if ([IO.File]::Exists($Stop)) { 'cancelled' } else { 'completed' }
} catch {
  $errorDetail = $_.ToString(); $reason='failed'
} finally {
  if ($held) { if (-not [OusiaDrag]::Button($false)) { $reason='failed'; $errorDetail='native-resize-release' } }
  if ($cursorSaved) { [void][OusiaDrag]::SetCursorPos($original.X,$original.Y) }
  Write-Record $Output @{ state=$reason; edge=$Edge; error=$errorDetail; anchor=$anchor; frequency=[Diagnostics.Stopwatch]::Frequency.ToString(); samples=$records.ToArray() }
}
if ($reason -eq 'failed') { exit 1 }
