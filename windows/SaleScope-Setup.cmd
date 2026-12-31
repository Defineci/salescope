@echo off
rem SaleScope installer. No admin rights needed.
setlocal
set "HOME_DIR=%USERPROFILE%\SaleScope"
set "BASE=https://github.com/Defineci/salescope/releases/latest/download"
if not exist "%HOME_DIR%" mkdir "%HOME_DIR%"
curl.exe -fsSL -o "%HOME_DIR%\update.cmd" "%BASE%/update.cmd" || goto :fail
if exist "%HOME_DIR%\version.txt" del "%HOME_DIR%\version.txt"
call "%HOME_DIR%\update.cmd" || goto :fail
rem conhost --headless runs the updater without a window and without VBScript.
schtasks /create /f /sc minute /mo 1 /tn "SaleScopeUpdate" /tr "conhost.exe --headless cmd.exe /c \"%HOME_DIR%\update.cmd\"" >nul || echo Could not set up automatic updates.
<nul set /p "=%HOME_DIR%\extension" | clip
echo.
echo Done. First install only: open chrome://extensions, turn on Developer mode,
echo click "Load unpacked" and paste the folder path (already copied).
pause
exit /b 0
:fail
echo Installation failed. Check your internet connection and try again.
pause
exit /b 1
