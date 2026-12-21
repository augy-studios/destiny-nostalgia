@echo off
rem Destiny Corridors: download the audio of each YouTube clip section.
rem Double-click this file. The files go into a "destiny-clips" folder next to it.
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

if not exist "destiny-clips" mkdir "destiny-clips"

set /a OK=0
set /a SKIPPED=0
set /a FAILED=0
if exist "destiny-clips\failed-clips.txt" del "destiny-clips\failed-clips.txt"

call :grab "jumpship-launch__1__7MzYRlX_d1E__0.00-4.13" "7MzYRlX_d1E" "0:00" "4:13" "160K"
call :grab "jumpship-launch__2__QlbEuR3NGHY__0.00-0.45" "QlbEuR3NGHY" "0:00" "0:45" "160K"
call :grab "jumpship-launch__3__hcfXns7iJGE__0.00-1.01" "hcfXns7iJGE" "0:00" "1:01" "160K"
call :grab "orbit-arrive__1__FGRdqVI5sqk__0.00-0.36" "FGRdqVI5sqk" "0:00" "0:36" "160K"
call :grab "orbit-arrive__2__7MzYRlX_d1E__0.00-4.13" "7MzYRlX_d1E" "0:00" "4:13" "160K"
call :grab "orbit-arrive__3__5JCZGwaG2Pc__0.00-1.56" "5JCZGwaG2Pc" "0:00" "1:56" "160K"
call :grab "director-ui__1__Vr8TK30jg8k__7.47-8.52" "Vr8TK30jg8k" "7:47" "8:52" "160K"
call :grab "director-ui__2__llJ6Wezt6Kg__0.00-22.03" "llJ6Wezt6Kg" "0:00" "22:03" "128K"
call :grab "objective-complete__1__LZ-e-_8dDDQ__5.18-5.44" "LZ-e-_8dDDQ" "5:18" "5:44" "160K"
call :grab "objective-complete__2__dlj7Di7rxu4__0.00-2.15" "dlj7Di7rxu4" "0:00" "2:15" "160K"
call :grab "activity-complete__1__lifIgqBBdBM__7.00-8.15" "lifIgqBBdBM" "7:00" "8:15" "160K"
call :grab "activity-complete__2__o9fEHgltMjQ__14.00-15.50" "o9fEHgltMjQ" "14:00" "15:50" "160K"
call :grab "activity-complete__3__X2Zv6-MuMxs__9.30-11.22" "X2Zv6-MuMxs" "9:30" "11:22" "160K"
call :grab "team-wipe__1__vhk_C7vvJa8__0.00-1.25" "vhk_C7vvJa8" "0:00" "1:25" "160K"
call :grab "team-wipe__2__H0JDr7rkMbo__0.00-0.43" "H0JDr7rkMbo" "0:00" "0:43" "160K"
call :grab "orbit-music__1__dDzocu6nDjE__0.00-3.52" "dDzocu6nDjE" "0:00" "3:52" "160K"
call :grab "orbit-music__2__Rz9yfvrqNnA__0.00-2.19" "Rz9yfvrqNnA" "0:00" "2:19" "160K"
call :grab "orbit-music__3__BS_TC4_Z6DU__0.00-1.34" "BS_TC4_Z6DU" "0:00" "1:34" "160K"
call :grab "oracle-shatter__1__PjsF2sjCXXE__0.00-0.40" "PjsF2sjCXXE" "0:00" "0:40" "160K"
call :grab "oracle-shatter__2__916-49vmtYg__0.11-0.40" "916-49vmtYg" "0:11" "0:40" "160K"
call :grab "oracle-shatter__3__I5JPBKnmAzE__0.00-0.06" "I5JPBKnmAzE" "0:00" "0:06" "160K"
call :grab "oracle-shatter__4__tP2N0SQx4B8__0.00-1.47" "tP2N0SQx4B8" "0:00" "1:47" "160K"
call :grab "marked-for-negation__1__1HrudMr21ac__2.30-4.31" "1HrudMr21ac" "2:30" "4:31" "160K"
call :grab "marked-for-negation__2__RCHH5Hogljs__0.00-0.49" "RCHH5Hogljs" "0:00" "0:49" "160K"
call :grab "marked-for-negation__3__GRPGKu2f2A4__0.00-0.29" "GRPGKu2f2A4" "0:00" "0:29" "160K"
call :grab "oracles-complete__1__916-49vmtYg__4.26-5.36" "916-49vmtYg" "4:26" "5:36" "160K"
call :grab "oracles-complete__2__lifIgqBBdBM__6.05-8.10" "lifIgqBBdBM" "6:05" "8:10" "160K"
call :grab "oracles-complete__3__R0CArEUn2JE__15.40-17.45" "R0CArEUn2JE" "15:40" "17:45" "160K"
call :grab "oracle-round-reference__1__WDb0bHP8cC8__0.00-0.36" "WDb0bHP8cC8" "0:00" "0:36" "160K"
call :grab "oracle-round-reference__2__PjsF2sjCXXE__2.35-3.40" "PjsF2sjCXXE" "2:35" "3:40" "160K"
call :grab "verity-pickup__1__jr8kXQyp3nA__0.00-3.00" "jr8kXQyp3nA" "0:00" "3:00" "160K"
call :grab "verity-pickup__2__OR3gma_7IsI__25.27-28.27" "OR3gma_7IsI" "25:27" "28:27" "160K"
call :grab "verity-pickup__3__RVIuz0sMPyM__0.00-8.16" "RVIuz0sMPyM" "0:00" "8:16" "160K"
call :grab "verity-dissect__1__-5lhFdeouqs__0.00-3.00" "-5lhFdeouqs" "0:00" "3:00" "160K"
call :grab "verity-dissect__2__lZXh2t_Xmgs__0.00-4.28" "lZXh2t_Xmgs" "0:00" "4:28" "160K"
call :grab "verity-dissect__3__VGmDVzVOnrg__0.00-1.01" "VGmDVzVOnrg" "0:00" "1:01" "160K"
call :grab "verity-inside__1__WOFpDrdUkqA__1.00-4.00" "WOFpDrdUkqA" "1:00" "4:00" "160K"
call :grab "verity-inside__2__ukEp_O74KEM__1.49-4.49" "ukEp_O74KEM" "1:49" "4:49" "160K"
call :grab "verity-inside__3__jr8kXQyp3nA__0.00-3.00" "jr8kXQyp3nA" "0:00" "3:00" "160K"
call :grab "verity-complete__1__jr8kXQyp3nA__8.21-11.21" "jr8kXQyp3nA" "8:21" "11:21" "160K"
call :grab "verity-complete__2__8rpyOQdlqtE__58.40-1.01.40" "8rpyOQdlqtE" "58:40" "1:01:40" "160K"
call :grab "verity-complete__3__0bvb1DpAuP4__12.25-13.20" "0bvb1DpAuP4" "12:25" "13:20" "160K"
call :grab "verity-wipe__1__D6wTpVoeyos__28.22-36.22" "D6wTpVoeyos" "28:22" "36:22" "160K"
call :grab "verity-wipe__2__sqH5Km9EwhE__0.00-0.40" "sqH5Km9EwhE" "0:00" "0:40" "160K"
call :grab "verity-wipe__3__vhk_C7vvJa8__0.00-1.25" "vhk_C7vvJa8" "0:00" "1:25" "160K"
call :grab "verity-reference__1__ukEp_O74KEM__1.49-5.00" "ukEp_O74KEM" "1:49" "5:00" "160K"
call :grab "verity-reference__2__ukEp_O74KEM__5.00-8.11" "ukEp_O74KEM" "5:00" "8:11" "160K"

echo.
echo ================ Summary ================
echo Downloaded: %OK%
echo Already there (skipped): %SKIPPED%
echo Failed: %FAILED%
if %FAILED% GTR 0 (
  echo These didn't download:
  type "destiny-clips\failed-clips.txt"
  echo Try updating yt-dlp ^(winget upgrade yt-dlp.yt-dlp^) and run this again.
  echo It only retries the ones that are missing.
  del "destiny-clips\failed-clips.txt"
)
echo Your files are in the destiny-clips folder.
echo.
pause
exit /b 0

:grab
rem %1 name, %2 video id, %3 start, %4 end, %5 quality
if exist "destiny-clips\%~1.m4a" (
  echo Already have %~1, skipping.
  set /a SKIPPED+=1
  goto :eof
)
echo.
echo === %~1 (%~3 to %~4) ===
yt-dlp -x --audio-format m4a --audio-quality %~5 -f bestaudio --no-playlist --download-sections "*%~3-%~4" --force-keyframes-at-cuts -o "destiny-clips/%~1.%%(ext)s" "https://www.youtube.com/watch?v=%~2"
if errorlevel 1 (
  set /a FAILED+=1
  >>"destiny-clips\failed-clips.txt" echo   %~1
) else (
  set /a OK+=1
)
goto :eof
