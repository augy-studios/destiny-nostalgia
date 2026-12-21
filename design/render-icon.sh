#!/usr/bin/env sh
# Builds the app icons from the home page's Ghost (main-site/images/ghost.png):
# DCT-main-v2.png (2250), DCT-512-v2.png, DCT-192-v2.png and favicon.ico, each
# the Ghost at 74% of the icon's width on the pale green background.
# Needs Python with Pillow. Run it from anywhere: sh design/render-icon.sh
set -e
cd "$(dirname "$0")"
python - <<'PY'
from PIL import Image

siteFolder = "../main-site/"
ghost = Image.open(siteFolder + "images/ghost.png").convert("RGBA")
backgroundColour = (204, 255, 204, 255)


# The icon at one size: the Ghost centred on the background.
def makeIcon(size):
    canvas = Image.new("RGBA", (size, size), backgroundColour)
    ghostSize = round(size * 0.74)
    resizedGhost = ghost.resize((ghostSize, ghostSize), Image.LANCZOS)
    offset = (size - ghostSize) // 2
    canvas.alpha_composite(resizedGhost, (offset, offset))
    return canvas.convert("RGB")


for name, size in (("DCT-main-v2", 2250), ("DCT-512-v2", 512), ("DCT-192-v2", 192)):
    makeIcon(size).save(siteFolder + name + ".png", optimize=True)
makeIcon(256).save(
    siteFolder + "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
PY
