@echo off
chcp 65001 >nul
title PenSync - APK yaratmaq
cd /d "%~dp0"

echo [1/6] Node.js yoxlanilir...
where node >nul 2>&1 || (echo [XETA] Node.js yoxdur. https://nodejs.org adresinden LTS versiyasini qurasdirin. & pause & exit /b 1)

echo [2/6] Asililiqlar yuklenir (npm install)...
call npm install || (echo [XETA] npm install ugursuz oldu. & pause & exit /b 1)

echo [3/6] Android layihesi yaradilir...
if not exist android (
    call npx cap add android || (echo [XETA] cap add ugursuz oldu. & pause & exit /b 1)
)
call npx @capacitor/assets generate --android >nul 2>&1
call npx cap sync android || (echo [XETA] cap sync ugursuz oldu. & pause & exit /b 1)
call node scripts\prepare-android.js || (echo [XETA] Android ayarlari yazilmadi. & pause & exit /b 1)

echo [4/6] Java/Android SDK yoxlanilir...
if not defined ANDROID_HOME if not defined ANDROID_SDK_ROOT (
    if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
if not defined ANDROID_HOME if not defined ANDROID_SDK_ROOT (
    echo [XETA] Android SDK tapilmadi. Android Studio qurasdirin: https://developer.android.com/studio
    pause & exit /b 1
)
if defined ANDROID_HOME (echo sdk.dir=%ANDROID_HOME:\=/%> android\local.properties)

echo [5/6] APK yigilir (ilk defe 5-15 deqiqe ceke biler)...
cd android
call gradlew.bat assembleDebug || (echo [XETA] APK yigilmadi. JDK 17 ve internet elaqesini yoxlayin. & cd .. & pause & exit /b 1)
cd ..

echo [6/6] Hazirdir.
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "PenSync_v9.apk" >nul
echo [OK] APK: %~dp0PenSync_v9.apk
explorer /select,"%~dp0PenSync_v9.apk"
pause
