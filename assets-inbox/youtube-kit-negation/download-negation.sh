#!/usr/bin/env bash
# Destiny Corridors: download the audio of each "Marked for Negation" clip section.
# Run it with:  bash download-negation.sh
# The files go into a "destiny-negation-clips" folder next to this script.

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

mkdir -p destiny-negation-clips

ok=0
skipped=0
failed=0
failed_list=""

grab() {
  # grab NAME VIDEO_ID START END QUALITY
  local out="destiny-negation-clips/$1.m4a"
  if [ -s "$out" ]; then
    echo "Already have $1, skipping."
    skipped=$((skipped + 1))
    return
  fi
  echo
  echo "=== $1 ($3 to $4) ==="
  if yt-dlp -x --audio-format m4a --audio-quality "$5" -f bestaudio --no-playlist \
      --download-sections "*$3-$4" --force-keyframes-at-cuts \
      -o "destiny-negation-clips/$1.%(ext)s" "https://www.youtube.com/watch?v=$2"; then
    ok=$((ok + 1))
  else
    failed=$((failed + 1))
    failed_list="$failed_list  $1"$'\n'
  fi
}

grab "marked-for-negation__1__u99d7m3j_ng__0.00-0.32" "u99d7m3j_ng" "0:00" "0:32" "160K"
grab "marked-for-negation__2__I_waMOwnvO0__0.00-1.20" "I_waMOwnvO0" "0:00" "1:20" "160K"
grab "marked-for-negation__3__RZ2B8fEmSAI__0.00-8.14" "RZ2B8fEmSAI" "0:00" "8:14" "160K"
grab "marked-for-negation__4__1rO1vD6g9EI__0.00-46.41" "1rO1vD6g9EI" "0:00" "46:41" "128K"
grab "marked-for-negation__5__1yAvEn7bI74__0.00-1.02.50" "1yAvEn7bI74" "0:00" "1:02:50" "128K"
grab "marked-for-negation__6__xvnJAnW6sTY__0.00-14.58" "xvnJAnW6sTY" "0:00" "14:58" "160K"
grab "marked-for-negation__7__qaXb-D98rc4__0.00-15.01" "qaXb-D98rc4" "0:00" "15:01" "160K"
grab "marked-for-negation__8__TfKex4i1-lc__0.00-0.17" "TfKex4i1-lc" "0:00" "0:17" "160K"
grab "marked-for-negation__9__-Sa0jWOsiqI__0.00-5.06" "-Sa0jWOsiqI" "0:00" "5:06" "160K"
grab "marked-for-negation__10__yo4bvAuEjdQ__2.25-3.50" "yo4bvAuEjdQ" "2:25" "3:50" "160K"
grab "marked-for-negation__11__lUtj3h0fcxw__24.37-44.40" "lUtj3h0fcxw" "24:37" "44:40" "128K"
grab "marked-for-negation__12__QyBeDT90kTQ__0.00-20.53" "QyBeDT90kTQ" "0:00" "20:53" "128K"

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
echo "Your files are in the destiny-negation-clips folder."
