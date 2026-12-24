// What every world's builder is handed: the nested groups it hangs its meshes
// in, the shader inputs they share, its quality level, and the lists that let
// destinillion-bodies.js animate the world and free it afterwards.

// The shader inputs every material of a world shares, so that one call to
// setSunDirection moves the light on all of them at once.
function createSharedInputs(THREE, look) {
  return {
    sunDirection: { value: new THREE.Vector3().fromArray(look.sun).normalize() },
    fillDirection: { value: new THREE.Vector3(0, 1, 0) },
    time: { value: 0 },
    presence: { value: 1 },
    sight: { value: 1 },
  };
}

// Builds the context for one world. `world` is its entry in WORLDS (see
// destinillion-bodies.js); its `look` holds:
//   sun            toward the Sun, for a camera on the +z side, until the
//                  journey points it at the real one
//   light          overrides of the light settings in surface.js
//   faceLongitude  the map longitude that faces +z
//   roll           the tilt of the axis across the view, in degrees
//   inclination    how far the north pole leans toward the camera, in degrees
//   spin           radians per second
// The groups: group > tilt (the axis) > orient (which longitude faces +z) >
// spinner (the slow spin). Hang what turns with the world on `spinner`, and
// rings or anything else that only shares its axis on `tilt`.
export function createContext(THREE, bodyId, world, options, level) {
  const look = world.look;
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  const orient = new THREE.Group();
  const spinner = new THREE.Group();
  group.add(tilt);
  tilt.add(orient);
  orient.add(spinner);
  tilt.rotation.set(THREE.MathUtils.degToRad(look.inclination), 0, THREE.MathUtils.degToRad(look.roll));
  orient.rotation.y = -Math.PI / 2 - THREE.MathUtils.degToRad(look.faceLongitude);
  return {
    THREE,
    bodyId,
    look,
    quality: level,
    options,
    shared: createSharedInputs(THREE, look),
    group,
    tilt,
    orient,
    spinner,
    // Functions called with the elapsed seconds on every moving frame.
    updaters: [],
    // The size of the world in its own units (1 for a planet), and how far
    // its rings, haze or rocks reach. A builder may change both.
    radius: 1,
    extent: 1,
  };
}

// Frees the geometry, the materials and the instance buffers of everything below
// `root`.
export function disposeTree(root) {
  root.traverse(function disposeObject(object) {
    if (object.isInstancedMesh) {
      object.dispose();
    }
    if (object.geometry) {
      object.geometry.dispose();
    }
    if (object.material) {
      if (Array.isArray(object.material)) {
        for (const material of object.material) {
          material.dispose();
        }
      } else {
        object.material.dispose();
      }
    }
  });
}
