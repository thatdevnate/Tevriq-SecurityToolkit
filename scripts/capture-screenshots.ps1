<#
.SYNOPSIS
  Captures README screenshots of every Tevriq page from a debug build.

.DESCRIPTION
  Starts the Vite dev server if needed, launches the debug build once per
  page with TEVRIQ_ROUTE set (a debug-only hook), waits for data to load,
  and saves a PNG of the window to docs/screenshots.

  Screenshots show real data from this PC. TEVRIQ_SCREENSHOT=1 (a debug-only
  override) forces "Hide personal details" on, so the user name, computer
  name, and profile paths are replaced. Installed software is still visible:
  review the images before committing them.

.EXAMPLE
  pwsh scripts/capture-screenshots.ps1
  pwsh scripts/capture-screenshots.ps1 -Pages dashboard,processes -Wait 12
#>
param(
  [string[]]$Pages = @("dashboard", "processes", "network", "startup", "settings"),
  [int]$Wait = 10,
  [string]$OutDir = (Join-Path $PSScriptRoot "..\docs\screenshots")
)

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$exe = Join-Path $root "target\debug\tevriq-desktop.exe"
if (-not (Test-Path $exe)) { throw "Debug build not found. Run 'pnpm dev' once first." }
New-Item -ItemType Directory -Force $OutDir | Out-Null

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
}
"@
[Win]::SetProcessDPIAware() | Out-Null

# The debug build loads its UI from the Vite dev server.
$vite = $null
if (-not (Get-NetTCPConnection -LocalPort 1420 -State Listen -ErrorAction SilentlyContinue)) {
  $vite = Start-Process pnpm.cmd -ArgumentList "--filter", "@tevriq/desktop", "dev" -WorkingDirectory $root -PassThru -WindowStyle Hidden
  Start-Sleep -Seconds 5
}

$routes = @{ dashboard = "/"; processes = "/processes"; network = "/network"; startup = "/startup"; settings = "/settings" }

try {
  foreach ($page in $Pages) {
    $env:TEVRIQ_ROUTE = $routes[$page]
    $env:TEVRIQ_SCREENSHOT = "1"
    $proc = Start-Process $exe -PassThru
    try {
      # Wait for the real app window: Tauri briefly creates small helper
      # windows, so require a full-size window titled "Tevriq".
      $deadline = (Get-Date).AddSeconds(30)
      $ready = $false
      while (-not $ready -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 300
        $proc.Refresh()
        if ($proc.MainWindowHandle -ne 0 -and $proc.MainWindowTitle -eq "Tevriq") {
          $probe = New-Object Win+RECT
          [Win]::GetWindowRect($proc.MainWindowHandle, [ref]$probe) | Out-Null
          $ready = ($probe.Right - $probe.Left) -gt 400
        }
      }
      if (-not $ready) { throw "Window did not appear for $page" }
      Start-Sleep -Seconds $Wait

      # Ask the window to render itself (PW_RENDERFULLCONTENT = 2). This
      # captures only Tevriq's own pixels, even if other windows cover it;
      # never copy from the screen, which could capture unrelated windows.
      $win = New-Object Win+RECT
      [Win]::GetWindowRect($proc.MainWindowHandle, [ref]$win) | Out-Null
      $full = New-Object System.Drawing.Bitmap ($win.Right - $win.Left), ($win.Bottom - $win.Top)
      $g = [System.Drawing.Graphics]::FromImage($full)
      $hdc = $g.GetHdc()
      $ok = [Win]::PrintWindow($proc.MainWindowHandle, $hdc, 2)
      $g.ReleaseHdc($hdc); $g.Dispose()
      if (-not $ok) { $full.Dispose(); throw "PrintWindow failed for $page" }

      # Crop away the invisible resize border using the DWM frame bounds.
      $frame = New-Object Win+RECT
      [Win]::DwmGetWindowAttribute($proc.MainWindowHandle, 9, [ref]$frame, [Runtime.InteropServices.Marshal]::SizeOf($frame)) | Out-Null
      $crop = New-Object System.Drawing.Rectangle ($frame.Left - $win.Left), ($frame.Top - $win.Top), ($frame.Right - $frame.Left), ($frame.Bottom - $frame.Top)
      $bmp = $full.Clone($crop, $full.PixelFormat)
      $full.Dispose()
      $w = $bmp.Width; $h = $bmp.Height
      $file = Join-Path $OutDir "$page.png"
      $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
      $bmp.Dispose()
      Write-Host "Saved $file ($w x $h)"
    }
    finally {
      Stop-Process -Id $proc.Id -ErrorAction SilentlyContinue
    }
  }
}
finally {
  Remove-Item Env:TEVRIQ_ROUTE, Env:TEVRIQ_SCREENSHOT -ErrorAction SilentlyContinue
  if ($vite) { Stop-Process -Id $vite.Id -ErrorAction SilentlyContinue }
}
