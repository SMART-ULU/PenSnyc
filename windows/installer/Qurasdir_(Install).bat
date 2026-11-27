@echo off
chcp 65001 >nul
title PenSync v9 - Qurasdirici
color 0B
echo ============================================================================
echo          PENSYNC v9 - KOMPUTERE QURASDIRMA
echo ============================================================================
echo.
if not exist "%~dp0app\PenSync.exe" (
    color 0C
    echo [XETA] "app\PenSync.exe" tapilmadi.
    echo        ZIP arxivini evvelce qovluga cixarin ^(Sag klik - Extract All^),
    echo        sonra bu fayli qovlugun icinden acin.
    echo.
    pause
    exit /b 1
)
echo Kohne versiya temizlenir ve PenSync qurasdirilir...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\install.ps1"
if errorlevel 1 (
    color 0C
    echo.
    echo [XETA] Qurasdirma ugursuz oldu.
    echo        Antivirusu yoxlayin ve ya faylin bloklanmadigini yoxlayin
    echo        ^(PenSync.exe - Sag klik - Properties - "Unblock"^).
    echo.
    pause
    exit /b 1
)
echo.
echo [OK] Qurasdirma tamamlandi!
echo [OK] Is masasinda ve Baslat menyusunda "PenSync" simcesi yaradildi.
echo [OK] Windows ile birlikde acilir: ekranin kenarinda kicik yuvarlaq simce qalir.
echo [i]  Taskbar-a berkitmek: asagi paneldeki PenSync duymesine sag klik - "Pin to taskbar".
echo [i]  Qisa yol: Ctrl + Alt + P - qelemi ac / bagla.
echo.
echo Proqram indi acilir...
timeout /t 2 >nul
start "" "%LOCALAPPDATA%\Programs\PenSync\PenSync.exe"
exit
