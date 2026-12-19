#!/usr/bin/env sh
# Renders dct-icon.svg to main-site's DCT-main.png (2250), DCT-512.png,
# DCT-192.png and favicon.ico. Needs Microsoft Edge and Python with Pillow.
# Run from this folder: sh render-icon.sh
set -e
cd "$(dirname "$0")"
printf '%s' '<!doctype html><style>html,body{margin:0;overflow:hidden}img{display:block;width:2250px;height:2250px}</style><img src="dct-icon.svg">' > render.html
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=2250,2250 \
  --screenshot="$(cygpath -w "$PWD")\\raw.png" "file:///$(cygpath -m "$PWD")/render.html" >/dev/null 2>&1
python - <<'PY'
from PIL import Image
src = Image.open("raw.png").convert("RGB")
out = "../main-site/"
src.save(out + "DCT-main.png", optimize=True)
for n in (512, 192):
    src.resize((n, n), Image.LANCZOS).save(out + f"DCT-{n}.png", optimize=True)
src.resize((256, 256), Image.LANCZOS).convert("RGBA").save(
    out + "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
PY
rm -f raw.png render.html
