$ErrorActionPreference = 'Stop'

if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Run the install and uninstall test on a disposable Windows Actions runner.'
}

function Get-AcrylicInstall {
    Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName -like 'SysMonitor Acrylic*' }
}

if (Get-AcrylicInstall) { throw 'Acrylic is already installed on the test runner.' }
$dist = Join-Path $PSScriptRoot '../dist/acrylic-release'
$installer = (Get-Item -LiteralPath (Join-Path $dist 'SysMonitor-0.1.0-acrylic-setup-x64.exe')).FullName
$result = Start-Process -FilePath $installer -ArgumentList '/S' -Wait -PassThru -WindowStyle Hidden
if ($result.ExitCode -ne 0) { throw "Setup returned $($result.ExitCode)." }

$registrations = @(Get-AcrylicInstall)
if ($registrations.Count -ne 1 -or $registrations[0].DisplayVersion -ne '0.1.0') {
    throw 'Expected one per-user uninstall entry for version 0.1.0.'
}
$quietCommand = $registrations[0].QuietUninstallString
if ($quietCommand -notmatch '^"(?<exe>[^"]+)" /currentuser /S$') {
    throw 'The uninstall entry does not contain the expected per-user command.'
}
$uninstaller = [IO.Path]::GetFullPath($Matches['exe'])
$installed = [IO.Path]::GetDirectoryName($uninstaller)
$userRoot = [IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\') + '\'
if (!$installed.StartsWith($userRoot, [StringComparison]::OrdinalIgnoreCase) -or
    [IO.Path]::GetFileName($uninstaller) -ne 'Uninstall SysMonitor Acrylic.exe') {
    throw 'Setup installed outside the per-user program directory.'
}
$shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) 'SysMonitor Acrylic.lnk'
try {
    $unpacked = Join-Path $dist 'win-unpacked'
    foreach ($file in @('SysMonitor-Acrylic.exe', 'resources/app.asar', 'resources/acrylic-keep.exe', 'resources/PresentMon.exe')) {
        $reference = (Get-FileHash -LiteralPath (Join-Path $unpacked $file)).Hash
        $actual = (Get-FileHash -LiteralPath (Join-Path $installed $file)).Hash
        if ($reference -ne $actual) { throw "Installed payload differs: $file" }
    }
    $shell = New-Object -ComObject WScript.Shell
    if (!(Test-Path -LiteralPath $shortcut) -or
        $shell.CreateShortcut($shortcut).TargetPath -ne (Join-Path $installed 'SysMonitor-Acrylic.exe')) {
        throw 'Start menu shortcut is missing or points to the wrong file.'
    }
    if (Get-Process -Name 'SysMonitor-Acrylic' -ErrorAction SilentlyContinue) {
        throw 'The installer unexpectedly started the monitor.'
    }
    Write-Host 'Silent setup, per-user registration, application files, and Start menu shortcut verified.'
}
finally {
    $result = Start-Process -FilePath $uninstaller -ArgumentList '/currentuser', '/S' -Wait -PassThru -WindowStyle Hidden
    if ($result.ExitCode -ne 0) { throw "Uninstall returned $($result.ExitCode)." }
    for ($attempt = 0; $attempt -lt 15; $attempt++) {
        if (!(Test-Path -LiteralPath $installed) -and !(Test-Path -LiteralPath $shortcut) -and !(Get-AcrylicInstall)) { break }
        Start-Sleep -Milliseconds 500
    }
    if ((Test-Path -LiteralPath $installed) -or (Test-Path -LiteralPath $shortcut) -or (Get-AcrylicInstall)) {
        throw 'Uninstall left installation files, the shortcut, or the uninstall entry.'
    }
    Write-Host 'Uninstall verified.'
}
