@echo off
rem Destiny Corridors: download the audio of each "Marked for Negation" clip section.
rem Double-click this file. The files go into a "destiny-negation-clips" folder next to it.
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

if not exist "destiny-negation-clips" mkdir "destiny-negation-clips"

set /a OK=0
set /a SKIPPED=0
set /a FAILED=0
if exist "destiny-negation-clips\failed-clips.txt" del "destiny-negation-clips\failed-clips.txt"

call :grab "marked-for-negation__1__u99d7m3j_ng__0.00-0.32" "u99d7m3j_ng" "0:00" "0:32" "160K"
call :grab "marked-for-negation__2__I_waMOwnvO0__0.00-1.20" "I_waMOwnvO0" "0:00" "1:20" "160K"
call :grab "marked-for-negation__3__RZ2B8fEmSAI__0.00-8.14" "RZ2B8fEmSAI" "0:00" "8:14" "160K"
call :grab "marked-for-negation__4__1rO1vD6g9EI__0.00-46.41" "1rO1vD6g9EI" "0:00" "46:41" "128K"
call :grab "marked-for-negation__5__1yAvEn7bI74__0.00-1.02.50" "1yAvEn7bI74" "0:00" "1:02:50" "128K"
call :grab "marked-for-negation__6__xvnJAnW6sTY__0.00-14.58" "xvnJAnW6sTY" "0:00" "14:58" "160K"
call :grab "marked-for-negation__7__qaXb-D98rc4__0.00-15.01" "qaXb-D98rc4" "0:00" "15:01" "160K"
call :grab "marked-for-negation__8__TfKex4i1-lc__0.00-0.17" "TfKex4i1-lc" "0:00" "0:17" "160K"
call :grab "marked-for-negation__9__-Sa0jWOsiqI__0.00-5.06" "-Sa0jWOsiqI" "0:00" "5:06" "160K"
call :grab "marked-for-negation__10__yo4bvAuEjdQ__2.25-3.50" "yo4bvAuEjdQ" "2:25" "3:50" "160K"
call :grab "marked-for-negation__11__lUtj3h0fcxw__24.37-44.40" "lUtj3h0fcxw" "24:37" "44:40" "128K"
call :grab "marked-for-negation__12__QyBeDT90kTQ__0.00-20.53" "QyBeDT90kTQ" "0:00" "20:53" "128K"

echo.
echo ================ Summary ================
echo Downloaded: %OK%
echo Already there (skipped): %SKIPPED%
echo Failed: %FAILED%
if %FAILED% GTR 0 (
  echo These didn't download:
  type "destiny-negation-clips\failed-clips.txt"
  echo Try updating yt-dlp ^(winget upgrade yt-dlp.yt-dlp^) and run this again.
  echo It only retries the ones that are missing.
  del "destiny-negation-clips\failed-clips.txt"
)
echo Your files are in the destiny-negation-clips folder.
echo.
pause
exit /b 0

:grab
rem %1 name, %2 video id, %3 start, %4 end, %5 quality
if exist "destiny-negation-clips\%~1.m4a" (
  echo Already have %~1, skipping.
  set /a SKIPPED+=1
  goto :eof
)
echo.
echo === %~1 (%~3 to %~4) ===
yt-dlp -x --audio-format m4a --audio-quality %~5 -f bestaudio --no-playlist --download-sections "*%~3-%~4" --force-keyframes-at-cuts -o "destiny-negation-clips/%~1.%%(ext)s" "https://www.youtube.com/watch?v=%~2"
if errorlevel 1 (
  set /a FAILED+=1
  >>"destiny-negation-clips\failed-clips.txt" echo   %~1
) else (
  set /a OK+=1
)
goto :eof
