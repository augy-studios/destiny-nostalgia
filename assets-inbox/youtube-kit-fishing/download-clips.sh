#!/usr/bin/env bash
# Destiny fishing: download the audio of each YouTube clip section.
# Run it with:  bash download-clips.sh
# The files go into a "destiny-fishing-clips" folder next to this script.

cd "$(dirname "$0")" || exit 1

missing=0
if ! command -v yt-dlp >/dev/null 2>&1; then
  echo "yt-dlp is not installed."
  missing=1
fi
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg is not installed."
  missing=1
fi
if [ "$missing" -ne 0 ]; then
  echo
  if [ "$(uname -s)" = "Darwin" ]; then
    echo "On a Mac, install them with Homebrew (https://brew.sh):"
    echo "  brew install yt-dlp ffmpeg"
  else
    echo "On Linux, install them with:"
    echo "  pipx install yt-dlp"
    echo "  and ffmpeg from your distro, e.g. 'sudo apt install ffmpeg' (Debian/Ubuntu),"
    echo "  'sudo dnf install ffmpeg' (Fedora) or 'sudo pacman -S ffmpeg' (Arch)."
  fi
  echo "Then run this script again."
  exit 1
fi

if ! command -v deno >/dev/null 2>&1; then
  echo "Tip: newer yt-dlp versions work best with YouTube when Deno is installed"
  echo "(mac: brew install deno). Carrying on without it."
  echo
fi

mkdir -p destiny-fishing-clips

ok=0
skipped=0
failed=0
failed_list=""

grab() {
  # grab NAME VIDEO_ID START END QUALITY
  local out="destiny-fishing-clips/$1.m4a"
  if [ -s "$out" ]; then
    echo "Already have $1, skipping."
    skipped=$((skipped + 1))
    return
  fi
  echo
  echo "=== $1 ($3 to $4) ==="
  if yt-dlp -x --audio-format m4a --audio-quality "$5" -f bestaudio --no-playlist \
      --download-sections "*$3-$4" --force-keyframes-at-cuts \
      -o "destiny-fishing-clips/$1.%(ext)s" "https://www.youtube.com/watch?v=$2"; then
    ok=$((ok + 1))
  else
    failed=$((failed + 1))
    failed_list="$failed_list  $1"$'\n'
  fi
}

grab "fishing-cast__1__kr9Urtv9H9M__0.19-0.38" "kr9Urtv9H9M" "0:19" "0:38" "160K"
grab "fishing-cast__2__ukbQG4nw_tQ__0.00-0.25" "ukbQG4nw_tQ" "0:00" "0:25" "160K"
grab "fishing-cast__3__83oCJ517lCs__0.10-2.10" "83oCJ517lCs" "0:10" "2:10" "160K"
grab "fishing-bite__1__KOzoNKjGcr4__0.00-0.33" "KOzoNKjGcr4" "0:00" "0:33" "160K"
grab "fishing-bite__2__83oCJ517lCs__32.00-40.00" "83oCJ517lCs" "32:00" "40:00" "160K"
grab "fishing-bite__3__ZY4c0R-SDOg__0.00-0.30" "ZY4c0R-SDOg" "0:00" "0:30" "160K"
grab "fishing-hook__1__SOwLW3LbBBY__0.00-0.11" "SOwLW3LbBBY" "0:00" "0:11" "160K"
grab "fishing-hook__2__ukbQG4nw_tQ__0.00-0.25" "ukbQG4nw_tQ" "0:00" "0:25" "160K"
grab "fishing-hook__3__gaviLe4qte8__0.00-2.20" "gaviLe4qte8" "0:00" "2:20" "160K"
grab "fishing-catch__1__Z5j1Rnj0isk__0.00-0.15" "Z5j1Rnj0isk" "0:00" "0:15" "160K"
grab "fishing-catch__2__jkQ1Qr2MQrE__0.00-1.00" "jkQ1Qr2MQrE" "0:00" "1:00" "160K"
grab "fishing-catch__3__83oCJ517lCs__52.30-58.25" "83oCJ517lCs" "52:30" "58:25" "160K"
grab "fishing-ambience__1__83oCJ517lCs__0.10-10.00" "83oCJ517lCs" "0:10" "10:00" "160K"
grab "fishing-ambience__2__83oCJ517lCs__10.00-20.00" "83oCJ517lCs" "10:00" "20:00" "160K"
grab "fishing-ambience__3__83oCJ517lCs__21.00-31.00" "83oCJ517lCs" "21:00" "31:00" "160K"
grab "fishing-miss__1__kr9Urtv9H9M__2.24-2.29" "kr9Urtv9H9M" "2:24" "2:29" "160K"
grab "fishing-miss__2__83oCJ517lCs__40.55-50.00" "83oCJ517lCs" "40:55" "50:00" "160K"
grab "fishing-miss__3__EveVWisZVwg__0.00-3.00" "EveVWisZVwg" "0:00" "3:00" "160K"
grab "fishing-music__1__2q4dWKUooTg__0.00-3.28" "2q4dWKUooTg" "0:00" "3:28" "160K"
grab "fishing-music__2__vu1UndnuC70__0.00-3.29" "vu1UndnuC70" "0:00" "3:29" "160K"
grab "fishing-music__3__0GZNwp3yXPY__0.00-3.17" "0GZNwp3yXPY" "0:00" "3:17" "160K"

echo
echo "================ Summary ================"
echo "Downloaded: $ok"
echo "Already there (skipped): $skipped"
echo "Failed: $failed"
if [ "$failed" -ne 0 ]; then
  echo "These didn't download:"
  printf "%s" "$failed_list"
  echo "Try updating yt-dlp (brew upgrade yt-dlp, or pipx upgrade yt-dlp) and run the script again."
  echo "It only retries the ones that are missing."
fi
echo "Your files are in the destiny-fishing-clips folder."
