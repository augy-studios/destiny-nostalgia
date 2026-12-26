// Explore: the air over The Outskirts. In the game the Trostland lies under a
// pale lavender sky, and what is far off goes blue and milky. Fishing keeps the
// lake's own colours; this only turns them once somebody flies there.

import { smoothStep } from "../../fishing/scene-terrain.js";

// The sky's colours on a dry day, by the names of its uniforms.
const FAIR_SKY = {
  zenithColour: "#8593b4", horizonColour: "#cdd2e6", hazeColour: "#cfd4e6", cloudLit: "#e9ebf4", cloudShade: "#b4bad0",
};
const FAIR_FOG = "#a9b2ca";
// How strong the haze is beside the lake's own.
const HAZE_SHARE = 1;

// Makes the turner of the air: update(weather) after the pond has set its own
// colours for a frame. `weather` is weather.js's snapshot, or null.
export function makeAir(THREE, pond) {
  const wanted = [];
  for (const name of Object.keys(FAIR_SKY)) {
    if (pond.sky.uniforms[name] !== undefined) {
      wanted.push({ value: pond.sky.uniforms[name].value, colour: new THREE.Color(FAIR_SKY[name]) });
    }
  }
  const fogColour = new THREE.Color(FAIR_FOG);
  // Soft light from everywhere: shadows are blue grey there, never black.
  const lights = { sun: null, sky: null };
  pond.group.traverse(function look(object) {
    if (object.isDirectionalLight === true) {
      lights.sun = object;
    }
    if (object.isHemisphereLight === true) {
      lights.sky = object;
    }
  });
  const skyLight = new THREE.Color("#c6cbe4");
  if (lights.sky !== null) {
    lights.sky.groundColor.set("#5f594e");
  }
  if (lights.sun !== null) {
    lights.sun.color.set("#ffe3d0");
  }
  return {
    update(weather) {
      let cloudiness = 0;
      if (weather !== null && weather !== undefined && Number.isFinite(weather.cloudiness)) {
        cloudiness = weather.cloudiness;
      }
      // Heavy clouds bring their own greys.
      const share = 1 - 0.8 * smoothStep(0.35, 1, cloudiness);
      for (const entry of wanted) {
        entry.value.lerp(entry.colour, share);
      }
      // The pond sets how bright both are anew each frame.
      if (lights.sky !== null) {
        lights.sky.intensity = lights.sky.intensity * (1 + 0.5 * share);
        lights.sky.color.lerp(skyLight, share);
      }
      if (lights.sun !== null) {
        lights.sun.intensity = lights.sun.intensity * (1 - 0.1 * share);
      }
      pond.fog.color.lerp(fogColour, share);
      pond.fog.density = pond.fog.density * (1 - (1 - HAZE_SHARE) * share);
    },
  };
}
