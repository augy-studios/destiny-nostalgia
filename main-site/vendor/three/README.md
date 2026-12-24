# Three.js for the site's 3D scenes

`three.site.r187b.min.js` is three.js **r187 (npm three@0.187.0)**, cut down
to the classes the site's 3D scenes use, and minified. Every 3D scene loads
this one file, so a player who plays several games downloads and keeps it
once (in the service worker's long-lived JOURNEY cache):

| Scene | Files | Names it uses |
| --- | --- | --- |
| Destinillion's journey | `js/play/destinillion-journey.js`, `js/play/destinillion-bodies.js`, `js/play/space/*.js` | 47 |
| The Oracles ring | `js/play/oracles-scene.js` | 21 |
| Verity's hall and the rooms inside | `js/play/verity-scene-common.js`, `js/play/verity-scene-hall.js`, `js/play/verity-scene-inside.js` | 36 |
| The Fishing ponds and the journal's fish | `js/fishing/*.js` | 55 |

MIT licence: see `LICENSE`; the `@license` banner is kept in the file.

- npm tarball `three-0.187.0.tgz`, sha256
  `ff540832ded0cfe919764d24a3d88f3e2a05f23303f876423e4f893841e90728`
- `three.site.r187b.min.js` sha256
  `977854c1da5ff6e7f9796c97ca37582c0ff7e31a2e632a294e3b03f080e36ff5`
  (600,622 bytes, about 150 KB gzip; the whole library minified is 748,850)

The file name carries the version, so it is served with a one-year
`immutable` Cache-Control (`vercel.json`). A new build gets a new name; change
it everywhere the old one is named:

- `DEFAULT_THREE_URL` in `js/play/destinillion-journey.js`
- `THREE_URL` in `js/play/oracles-scene.js` and `js/play/verity-scene-common.js`
- `THREE_URL` in `js/fishing/scene.js`, `js/fishing/screen.js` and
  `js/fishing/fish-thumbnails.js`
- the JOURNEY_FILES list in `sw.js` (and `longLived` in
  `scripts/test-fishing.mjs`)

## Rebuilding

The scenes may use only the names below. If one starts using another
`THREE.*` class, rebuild, or that scene falls back to its still view.
`scripts/test-fishing.mjs` checks every scene's code against the list, and
that each scene names this file.

```sh
npm pack three@0.187.0 --ignore-scripts
mkdir pkg && tar -xzf three-0.187.0.tgz -C pkg
# entry.js: export { <the names below, comma-separated> } from "./pkg/package/build/three.module.js";
npx esbuild@0.25.12 entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.site.r187b.min.js
```

To list the names the scenes use now (run in `main-site/`):
`grep -oh 'THREE\.[A-Za-z0-9_]*' js/play/destinillion-journey.js js/play/destinillion-bodies.js js/play/space/*.js js/play/oracles-scene.js js/play/verity-scene-*.js js/fishing/*.js | sort -u`

Today that is 63 of the 65 names below. Two exports, `FrontSide` and `Line`,
are no longer used by any scene; the next rebuild can leave them out.

The build is reproducible: the earlier journey-only build
(`three.journey.r187.min.js`, its 57 names, the same steps) came out byte for
byte as its recorded sha256
(`c070cdb3b2af56a43c71f5ed9700e170dfbecb76b54a79cd3c950ed8147f95e7`). That
file served Destinillion, Oracles and Verity, whose names are all among its
57; this build replaces it. Fishing adds 6 names: `ACESFilmicToneMapping`,
`DirectionalLight`, `LinearFilter`, `MeshLambertMaterial`,
`NeutralToneMapping`, `PCFShadowMap` (sun shadows, tone mapping and simpler
lit materials). Most of WebGLRenderer (render targets, depth textures and so
on) is in the file whatever is listed, since the renderer itself uses it.

The `b` build adds 2 names for Fishing's post-processing
(`js/fishing/scene-post.js`), `HalfFloatType` and `WebGLRenderTarget`, and is
otherwise the 63-name build it replaces (`three.site.r187.min.js`, sha256
`7c0bf0f1e27d52ce3f1a501cb50ec58aadc35cfea000235667a54675352f02af`, which
these same steps reproduce byte for byte).

## Exports (65)

ACESFilmicToneMapping AdditiveBlending BackSide Box3 BoxGeometry BufferAttribute
BufferGeometry CanvasTexture CatmullRomCurve3 CircleGeometry ClampToEdgeWrapping Color
ConeGeometry CustomBlending CustomToneMapping CylinderGeometry DirectionalLight DoubleSide
DynamicDrawUsage Euler ExtrudeGeometry FrontSide Group HalfFloatType HemisphereLight IcosahedronGeometry
InstancedBufferAttribute InstancedBufferGeometry InstancedMesh Line LineBasicMaterial
LineSegments LinearFilter MathUtils Matrix4 Mesh MeshBasicMaterial MeshLambertMaterial
MeshStandardMaterial NeutralToneMapping NormalBlending OneFactor PCFShadowMap
PerspectiveCamera PlaneGeometry PointLight Points Quaternion RepeatWrapping RingGeometry
SRGBColorSpace Scene ShaderChunk ShaderMaterial Shape SphereGeometry Sprite SpriteMaterial
TextureLoader TorusGeometry TubeGeometry Vector2 Vector3 WebGLRenderTarget WebGLRenderer
