@echo off
chcp 65001 >nul
title PenSync - Proqrami Sil
if exist "%~dp0app\uninstall.ps1" (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\uninstall.ps1"
) else if exist "%~dp0uninstall.ps1" (
    copy /Y "%~dp0uninstall.ps1" "%TEMP%\PenSync_uninstall.ps1" >nul
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\PenSync_uninstall.ps1"
) else (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%LOCALAPPDATA%\Programs\PenSync\uninstall.ps1"
)
exit
