@echo off
rem Destiny fishing: download the audio of each YouTube clip section.
rem Double-click this file. The files go into a "destiny-fishing-clips" folder next to it.
setlocal
cd /d "%~dp0"

set "MISSING=0"
where yt-dlp >nul 2>nul
if errorlevel 1 (
  echo yt-dlp is not installed.
  set "MISSING=1"
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo ffmpeg is not installed.
  set "MISSING=1"
)
if "%MISSING%"=="1" (
  echo.
  echo Open PowerShell or Command Prompt and run these two lines:
  echo   winget install yt-dlp.yt-dlp
  echo   winget install Gyan.FFmpeg
  echo Then close that window, open a new one, and double-click this file again.
  echo.
  pause
  exit /b 1
)

where deno >nul 2>nul
if errorlevel 1 (
  echo Tip: newer yt-dlp versions work best with YouTube when Deno is installed
  echo ^(winget install DenoLand.Deno^). Carrying on without it.
  echo.
)

if not exist "destiny-fishing-clips" mkdir "destiny-fishing-clips"

set /a OK=0
set /a SKIPPED=0
set /a FAILED=0
if exist "destiny-fishing-clips\failed-clips.txt" del "destiny-fishing-clips\failed-clips.txt"

call :grab "fishing-cast__1__kr9Urtv9H9M__0.19-0.38" "kr9Urtv9H9M" "0:19" "0:38" "160K"
call :grab "fishing-cast__2__ukbQG4nw_tQ__0.00-0.25" "ukbQG4nw_tQ" "0:00" "0:25" "160K"
call :grab "fishing-cast__3__83oCJ517lCs__0.10-2.10" "83oCJ517lCs" "0:10" "2:10" "160K"
call :grab "fishing-bite__1__KOzoNKjGcr4__0.00-0.33" "KOzoNKjGcr4" "0:00" "0:33" "160K"
call :grab "fishing-bite__2__83oCJ517lCs__32.00-40.00" "83oCJ517lCs" "32:00" "40:00" "160K"
call :grab "fishing-bite__3__ZY4c0R-SDOg__0.00-0.30" "ZY4c0R-SDOg" "0:00" "0:30" "160K"
call :grab "fishing-hook__1__SOwLW3LbBBY__0.00-0.11" "SOwLW3LbBBY" "0:00" "0:11" "160K"
call :grab "fishing-hook__2__ukbQG4nw_tQ__0.00-0.25" "ukbQG4nw_tQ" "0:00" "0:25" "160K"
call :grab "fishing-hook__3__gaviLe4qte8__0.00-2.20" "gaviLe4qte8" "0:00" "2:20" "160K"
call :grab "fishing-catch__1__Z5j1Rnj0isk__0.00-0.15" "Z5j1Rnj0isk" "0:00" "0:15" "160K"
call :grab "fishing-catch__2__jkQ1Qr2MQrE__0.00-1.00" "jkQ1Qr2MQrE" "0:00" "1:00" "160K"
call :grab "fishing-catch__3__83oCJ517lCs__52.30-58.25" "83oCJ517lCs" "52:30" "58:25" "160K"
call :grab "fishing-ambience__1__83oCJ517lCs__0.10-10.00" "83oCJ517lCs" "0:10" "10:00" "160K"
call :grab "fishing-ambience__2__83oCJ517lCs__10.00-20.00" "83oCJ517lCs" "10:00" "20:00" "160K"
call :grab "fishing-ambience__3__83oCJ517lCs__21.00-31.00" "83oCJ517lCs" "21:00" "31:00" "160K"
call :grab "fishing-miss__1__kr9Urtv9H9M__2.24-2.29" "kr9Urtv9H9M" "2:24" "2:29" "160K"
call :grab "fishing-miss__2__83oCJ517lCs__40.55-50.00" "83oCJ517lCs" "40:55" "50:00" "160K"
call :grab "fishing-miss__3__EveVWisZVwg__0.00-3.00" "EveVWisZVwg" "0:00" "3:00" "160K"
call :grab "fishing-music__1__2q4dWKUooTg__0.00-3.28" "2q4dWKUooTg" "0:00" "3:28" "160K"
call :grab "fishing-music__2__vu1UndnuC70__0.00-3.29" "vu1UndnuC70" "0:00" "3:29" "160K"
call :grab "fishing-music__3__0GZNwp3yXPY__0.00-3.17" "0GZNwp3yXPY" "0:00" "3:17" "160K"

echo.
echo ================ Summary ================
echo Downloaded: %OK%
echo Already there (skipped): %SKIPPED%
echo Failed: %FAILED%
if %FAILED% GTR 0 (
  echo These didn't download:
  type "destiny-fishing-clips\failed-clips.txt"
  echo Try updating yt-dlp ^(winget upgrade yt-dlp.yt-dlp^) and run this again.
  echo It only retries the ones that are missing.
  del "destiny-fishing-clips\failed-clips.txt"
)
echo Your files are in the destiny-fishing-clips folder.
echo.
pause
exit /b 0

:grab
rem %1 name, %2 video id, %3 start, %4 end, %5 quality
if exist "destiny-fishing-clips\%~1.m4a" (
  echo Already have %~1, skipping.
  set /a SKIPPED+=1
  goto :eof
)
echo.
echo === %~1 (%~3 to %~4) ===
yt-dlp -x --audio-format m4a --audio-quality %~5 -f bestaudio --no-playlist --download-sections "*%~3-%~4" --force-keyframes-at-cuts -o "destiny-fishing-clips/%~1.%%(ext)s" "https://www.youtube.com/watch?v=%~2"
if errorlevel 1 (
  set /a FAILED+=1
  >>"destiny-fishing-clips\failed-clips.txt" echo   %~1
) else (
  set /a OK+=1
)
goto :eof
