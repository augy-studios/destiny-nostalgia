# Three.js for Destinillion's journey scene and the Fishing ponds

`three.site.r187.min.js` is three.js **r187 (npm three@0.187.0)**, cut down
to the classes the site's two 3D scenes use (Destinillion's journey:
`js/play/destinillion-journey.js` and `js/play/destinillion-bodies.js`; and
Fishing: `js/fishing/*.js`) and minified. Both games load this one file, so
a player who plays both downloads and keeps it once. MIT licence: see
`LICENSE`; the `@license` banner is kept in the file.

- npm tarball `three-0.187.0.tgz`, sha256
  `ff540832ded0cfe919764d24a3d88f3e2a05f23303f876423e4f893841e90728`
- `three.site.r187.min.js` sha256
  `7c0bf0f1e27d52ce3f1a501cb50ec58aadc35cfea000235667a54675352f02af`
  (600,578 bytes, about 150 KB gzip; the whole library minified is 748,850)

The file name carries the version, so it is served with a one-year
`immutable` Cache-Control (`vercel.json`). A new build gets a new name; change
`DEFAULT_THREE_URL` in destinillion-journey.js, `THREE_URL` in
js/fishing/scene.js, screen.js and fish-thumbnails.js, and the file list in
`sw.js` with it.

## Rebuilding

The scenes may use only the names below. If one starts using another
`THREE.*` class, rebuild, or that scene falls back to its still view
(`scripts/test-fishing.mjs` checks the fishing code against the list).

```sh
npm pack three@0.187.0 --ignore-scripts
mkdir pkg && tar -xzf three-0.187.0.tgz -C pkg
# entry.js: export { <the names below, comma-separated> } from "./pkg/package/build/three.module.js";
npx esbuild@0.25.12 entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.site.r187.min.js
```

To list the names the scenes use now:
`grep -oh 'THREE\.[A-Za-z0-9_]*' js/play/destinillion-journey.js js/play/destinillion-bodies.js js/fishing/*.js | sort -u`

The build is reproducible: the earlier journey-only build (its 57 names, the
same steps) came out byte for byte as its recorded sha256
(`c070cdb3b2af56a43c71f5ed9700e170dfbecb76b54a79cd3c950ed8147f95e7`).
Fishing adds 6 names to the journey's: `ACESFilmicToneMapping`, `DirectionalLight`, `LinearFilter`, `MeshLambertMaterial`, `NeutralToneMapping`, `PCFShadowMap`
(sun shadows, tone mapping and simpler lit materials). Most of WebGLRenderer
(render targets, depth textures and so on) is in the file whatever is listed,
since the renderer itself uses it.

## Exports (63)

ACESFilmicToneMapping AdditiveBlending BackSide Box3 BoxGeometry BufferAttribute
BufferGeometry CanvasTexture CatmullRomCurve3 CircleGeometry ClampToEdgeWrapping Color
ConeGeometry CustomBlending CustomToneMapping CylinderGeometry DirectionalLight DoubleSide
DynamicDrawUsage Euler ExtrudeGeometry FrontSide Group HemisphereLight IcosahedronGeometry
InstancedBufferAttribute InstancedBufferGeometry InstancedMesh Line LineBasicMaterial
LineSegments LinearFilter MathUtils Matrix4 Mesh MeshBasicMaterial MeshLambertMaterial
MeshStandardMaterial NeutralToneMapping NormalBlending OneFactor PCFShadowMap
PerspectiveCamera PlaneGeometry PointLight Points Quaternion RepeatWrapping RingGeometry
SRGBColorSpace Scene ShaderChunk ShaderMaterial Shape SphereGeometry Sprite SpriteMaterial
TextureLoader TorusGeometry TubeGeometry Vector2 Vector3 WebGLRenderer
