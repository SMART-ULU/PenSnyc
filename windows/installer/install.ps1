# PenSync v9 — quraşdırma (yalnız cari istifadəçi üçün, admin hüququ lazım deyil)
$ErrorActionPreference = "Stop"
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $src
$installDir = Join-Path $env:LOCALAPPDATA "Programs\PenSync"
$exeSrc = Join-Path $src "PenSync.exe"
if (-not (Test-Path $exeSrc)) { Write-Host "[XETA] app\PenSync.exe tapilmadi."; exit 1 }

# 1) İşləyən köhnə nüsxələri bağla (v9 exe, v8 exe və v8-in PowerShell skripti)
Get-Process -Name "PenSync","EkranLovhesi" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
try {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='wscript.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match 'PenSync(\.ps1|_Launcher)' } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
} catch {}
Start-Sleep -Milliseconds 700

# 2) Köhnə versiyaların qalıqlarını təmizlə (v8.x və "Ekran Lövhəsi Pro")
$oldDir = Join-Path $env:LOCALAPPDATA "Programs\EkranLovhesiPro"
if (Test-Path $oldDir) { Remove-Item $oldDir -Recurse -Force -ErrorAction SilentlyContinue }
if (Test-Path $installDir) {
    Get-ChildItem $installDir -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
}
$desktop = [Environment]::GetFolderPath("Desktop")
$startup = [Environment]::GetFolderPath("Startup")
$programs = [Environment]::GetFolderPath("Programs")
foreach ($f in @($desktop, $startup)) {
    Get-ChildItem $f -Filter "Ekran L*Pro.lnk" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $f "PenSync.lnk") -Force -ErrorAction SilentlyContinue
}
Get-ChildItem $programs -Directory -Filter "Ekran L*Pro" -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\EkranLovhesiPro" -Recurse -Force -ErrorAction SilentlyContinue

# 3) Faylları köçür
New-Item -ItemType Directory -Path $installDir -Force | Out-Null
Copy-Item $exeSrc (Join-Path $installDir "PenSync.exe") -Force
Copy-Item (Join-Path $src "uninstall.ps1") (Join-Path $installDir "uninstall.ps1") -Force
$icoSrc = Join-Path $src "PenSync.ico"
if (Test-Path $icoSrc) { Copy-Item $icoSrc (Join-Path $installDir "PenSync.ico") -Force }
$sil = Join-Path $root "Sil_(Uninstall).bat"
if (Test-Path $sil) { Copy-Item $sil (Join-Path $installDir "Sil.bat") -Force }
foreach ($doc in @("OXU_MENI.txt", "DEYISIKLIKLER.txt")) {
    $p = Join-Path $root $doc
    if (Test-Path $p) { Copy-Item $p (Join-Path $installDir $doc) -Force }
}
$exe = Join-Path $installDir "PenSync.exe"
if (-not (Test-Path $exe)) { Write-Host "[XETA] Fayllar kopyalanmadi."; exit 1 }
Unblock-File $exe -ErrorAction SilentlyContinue
$ico = Join-Path $installDir "PenSync.ico"
$iconLoc = if (Test-Path $ico) { "$ico,0" } else { "$exe,0" }

# 4) Simcələr
$ws = New-Object -ComObject WScript.Shell
$menu = Join-Path $programs "PenSync"
New-Item -ItemType Directory -Path $menu -Force | Out-Null
foreach ($lnkPath in @((Join-Path $desktop "PenSync.lnk"), (Join-Path $menu "PenSync.lnk"))) {
    $sc = $ws.CreateShortcut($lnkPath)
    $sc.TargetPath = $exe
    $sc.WorkingDirectory = $installDir
    $sc.IconLocation = $iconLoc
    $sc.Description = "PenSync v9 — klik: qələm dərhal aktiv olur"
    $sc.Save()
}

# 5) Windows ilə birlikdə açılma (yalnız ekran simcəsi görünür)
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
New-Item -Path $run -Force -ErrorAction SilentlyContinue | Out-Null
Set-ItemProperty -Path $run -Name "PenSync" -Value "`"$exe`" /dock"

# 6) .pensync layihə faylları PenSync ilə açılsın
$cls = "HKCU:\Software\Classes"
New-Item -Path "$cls\.pensync" -Force | Out-Null
Set-ItemProperty -Path "$cls\.pensync" -Name "(default)" -Value "PenSync.Project"
New-Item -Path "$cls\PenSync.Project\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "$cls\PenSync.Project" -Name "(default)" -Value "PenSync layihəsi"
Set-ItemProperty -Path "$cls\PenSync.Project\DefaultIcon" -Name "(default)" -Value $iconLoc
New-Item -Path "$cls\PenSync.Project\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "$cls\PenSync.Project\shell\open\command" -Name "(default)" -Value "`"$exe`" `"%1`""

# 7) "Tətbiqlər" siyahısında görünsün
$reg = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\PenSync"
New-Item -Path $reg -Force | Out-Null
$size = [int]((Get-Item $exe).Length / 1024)
Set-ItemProperty -Path $reg -Name "DisplayName" -Value "PenSync v9"
Set-ItemProperty -Path $reg -Name "DisplayIcon" -Value $iconLoc
Set-ItemProperty -Path $reg -Name "DisplayVersion" -Value "9.7.7"
Set-ItemProperty -Path $reg -Name "Publisher" -Value "PenSync"
Set-ItemProperty -Path $reg -Name "InstallLocation" -Value $installDir
Set-ItemProperty -Path $reg -Name "EstimatedSize" -Value $size -Type DWord
Set-ItemProperty -Path $reg -Name "NoModify" -Value 1 -Type DWord
Set-ItemProperty -Path $reg -Name "NoRepair" -Value 1 -Type DWord
Set-ItemProperty -Path $reg -Name "UninstallString" -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $installDir 'uninstall.ps1')`""

try { Start-Process "ie4uinit.exe" -ArgumentList "-show" -NoNewWindow -Wait -ErrorAction SilentlyContinue } catch {}
exit 0
