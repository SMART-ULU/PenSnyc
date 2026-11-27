# PenSync v9 — silmə
$ErrorActionPreference = "SilentlyContinue"
$installDir = Join-Path $env:LOCALAPPDATA "Programs\PenSync"

Get-Process -Name "PenSync","EkranLovhesi" | Stop-Process -Force
Start-Sleep -Milliseconds 700

$desktop = [Environment]::GetFolderPath("Desktop")
$startup = [Environment]::GetFolderPath("Startup")
$programs = [Environment]::GetFolderPath("Programs")
$pinned = Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"
foreach ($f in @($desktop, $startup, $pinned)) {
    Remove-Item (Join-Path $f "PenSync.lnk") -Force
    Get-ChildItem $f -Filter "Ekran L*Pro.lnk" | Remove-Item -Force
}
Remove-Item (Join-Path $programs "PenSync") -Recurse -Force
Remove-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "PenSync"
Remove-Item "HKCU:\Software\Classes\.pensync" -Recurse -Force
Remove-Item "HKCU:\Software\Classes\PenSync.Project" -Recurse -Force
foreach ($k in "PenSync", "EkranLovhesiPro") { Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$k" -Recurse -Force }

# Quraşdırma qovluğunu bu skript bitəndən sonra sil (skript özü həmin qovluqdadır)
Start-Process -WindowStyle Hidden cmd.exe -ArgumentList "/c timeout /t 2 >nul & rmdir /s /q `"$installDir`""

Add-Type -AssemblyName PresentationFramework
[System.Windows.MessageBox]::Show("PenSync kompüterdən silindi.`n`nAyarlarınız və son lövhə bu qovluqda qaldı (istəsəniz silə bilərsiniz):`n$env:LOCALAPPDATA\PenSync", "PenSync") | Out-Null
