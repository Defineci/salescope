@echo off
rem SaleScope updater, run by the scheduled task "SaleScopeUpdate".
setlocal
set "HOME_DIR=%~dp0"
set "BASE=https://github.com/Defineci/salescope/releases/latest/download"
set "TMPD=%TEMP%\salescope"
if not exist "%TMPD%" mkdir "%TMPD%"
curl.exe -fsSL -o "%TMPD%\version.txt" "%BASE%/version.txt" || exit /b 1
set "NEW="
set /p NEW=<"%TMPD%\version.txt"
set "OLD="
if exist "%HOME_DIR%version.txt" set /p OLD=<"%HOME_DIR%version.txt"
if "%NEW%"=="%OLD%" if exist "%HOME_DIR%extension\manifest.json" exit /b 0
curl.exe -fsSL -o "%TMPD%\salescope.zip" "%BASE%/salescope.zip" || exit /b 1
if not exist "%HOME_DIR%extension" mkdir "%HOME_DIR%extension"
tar.exe -xf "%TMPD%\salescope.zip" -C "%HOME_DIR%extension" || exit /b 1
copy /y "%TMPD%\version.txt" "%HOME_DIR%version.txt" >nul
exit /b 0
