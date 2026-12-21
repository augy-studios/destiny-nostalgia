# Three.js for the 3D scenes (Destinillion, Oracles and Verity)

`three.journey.r187.min.js` is three.js **r187 (npm three@0.187.0)**, cut down
to the classes the site's 3D scenes use (Destinillion's journey in
`js/play/destinillion-journey.js` and `js/play/destinillion-bodies.js`, the
Oracles ring in `js/play/oracles-scene.js`, and the Verity rooms and hall in
`js/play/verity-scene-*.js`) and minified. The file name still says "journey"
because Destinillion was first. MIT licence: see `LICENSE`;
the `@license` banner is kept in the file.

- npm tarball `three-0.187.0.tgz`, sha256
  `ff540832ded0cfe919764d24a3d88f3e2a05f23303f876423e4f893841e90728`
- `three.journey.r187.min.js` sha256
  `c070cdb3b2af56a43c71f5ed9700e170dfbecb76b54a79cd3c950ed8147f95e7`
  (598,050 bytes, about 150 KB gzip; the whole library minified is 748,850)

The file name carries the version, so it is served with a one-year
`immutable` Cache-Control (`vercel.json`). A new build gets a new name; change
`DEFAULT_THREE_URL` in destinillion-journey.js, `THREE_URL` in oracles-scene.js
and in verity-scene-common.js, and the file list in `sw.js` with it.

## Rebuilding

The scenes may use only the names below. If one starts using another
`THREE.*` class, rebuild, or that scene falls back to the still view.

```sh
npm pack three@0.187.0 --ignore-scripts
mkdir pkg && tar -xzf three-0.187.0.tgz -C pkg
# entry.js: export { <the names below, comma-separated> } from "./pkg/package/build/three.module.js";
npx esbuild@0.25.12 entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=three.journey.r187.min.js
```

To list the names the scenes use now:
`grep -oh 'THREE\.[A-Za-z0-9_]*' js/play/destinillion-journey.js js/play/destinillion-bodies.js js/play/oracles-scene.js js/play/verity-scene-*.js | sort -u`

## Exports (57)

AdditiveBlending BackSide Box3 BoxGeometry BufferAttribute BufferGeometry CanvasTexture 
CatmullRomCurve3 CircleGeometry ClampToEdgeWrapping Color ConeGeometry CustomBlending 
CustomToneMapping CylinderGeometry DoubleSide DynamicDrawUsage Euler ExtrudeGeometry FrontSide 
Group HemisphereLight IcosahedronGeometry InstancedBufferAttribute InstancedBufferGeometry 
InstancedMesh Line LineBasicMaterial LineSegments MathUtils Matrix4 Mesh MeshBasicMaterial 
MeshStandardMaterial NormalBlending OneFactor PerspectiveCamera PlaneGeometry PointLight Points 
Quaternion RepeatWrapping RingGeometry SRGBColorSpace Scene ShaderChunk ShaderMaterial Shape 
SphereGeometry Sprite SpriteMaterial TextureLoader TorusGeometry TubeGeometry Vector2 Vector3 
WebGLRenderer
