// Explore: what the Sanctified Mind's arena is painted with where Fishing never
// looked: ribbed cliff rock, Vex plating and moss, the leaves on one picture,
// the small lights of the Vex, the cloud sky behind you, and the milk, which
// here goes all the way round. All of it is made by code.

import { noiseCells, tilingNoise } from "./sanctified-mind-around-noise.js";

// The surfaces of the garden's material (see makeGardenMaterial).
export const ROCK = 0;
export const PLATING = 1;
export const PALE = 2;

// How a corner says what it is made of: the surface, and how mossy it is (0 to
// 1), in one number.
export function surfaceCode(surface, moss) {
  return surface + 0.01 + 0.95 * Math.min(1, Math.max(0, moss));
}

/* ------------------------------------------------------------------ */
/* Pictures                                                             */
/* ------------------------------------------------------------------ */

// Fills a square canvas pixel by pixel, a few rows at a time so that the page
// can go on. `colourAt(across, down)` (both 0 to 1) gives [red, green, blue].
async function paintPixels(size, breathe, colourAt) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const colour = colourAt(column / size, row / size);
      const index = (row * size + column) * 4;
      image.data[index] = colour[0];
      image.data[index + 1] = colour[1];
      image.data[index + 2] = colour[2];
      image.data[index + 3] = 255;
    }
    if (row % 16 === 0) {
      await breathe();
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

// The cliffs' rock: long upright grooves that wander as if the stone had once
// run down, thin cracks between them and pale mineral stains. Tiles.
async function paintRock(size, random, breathe) {
  const bend = noiseCells(random, 4, 3);
  const broad = noiseCells(random, 9, 3);
  const ribs = noiseCells(random, 30, 4);
  const threads = noiseCells(random, 96, 7);
  const grit = noiseCells(random, 170, 120);
  const layers = noiseCells(random, 5, 34);
  return paintPixels(size, breathe, function rockAt(across, down) {
    const place = across + 0.07 * (tilingNoise(bend, across, down) - 0.5);
    const rib = 1 - Math.abs(tilingNoise(ribs, place, down) * 2 - 1);
    const thread = 1 - Math.abs(tilingNoise(threads, place, down) * 2 - 1);
    let light = 0.2 + 0.34 * tilingNoise(broad, place, down) + 0.3 * rib * rib + 0.16 * thread;
    light = light + 0.16 * (tilingNoise(grit, across, down) - 0.5) + 0.12 * (tilingNoise(layers, across, down) - 0.5);
    // A crack where two ribs meet.
    if (rib < 0.16) {
      light = light * (0.35 + rib * 4);
    }
    const stain = Math.max(0, thread - 0.86) * 3 * Math.max(0, tilingNoise(broad, across + 0.4, down) - 0.45);
    const value = Math.min(1, Math.max(0, light));
    return [40 + value * 176 + stain * 90, 46 + value * 184 + stain * 100, 44 + value * 176 + stain * 96];
  });
}

// Moss and short ground leaves: soft cushions, each with a dark foot. Tiles.
async function paintMoss(size, random, breathe) {
  const drift = noiseCells(random, 4, 4);
  const cushions = noiseCells(random, 23, 23);
  const leaves = noiseCells(random, 74, 74);
  const grit = noiseCells(random, 190, 190);
  return paintPixels(size, breathe, function mossAt(across, down) {
    const cushion = tilingNoise(cushions, across, down);
    const leaf = 1 - Math.abs(tilingNoise(leaves, across, down) * 2 - 1);
    let light = 0.12 + 0.46 * cushion + 0.24 * leaf * leaf + 0.24 * (tilingNoise(grit, across, down) - 0.5);
    light = Math.min(1, Math.max(0.03, light + 0.24 * (tilingNoise(drift, across, down) - 0.5)));
    const dry = tilingNoise(drift, down + 0.3, across);
    return [26 + light * (118 + 44 * dry), 38 + light * 162, 26 + light * (112 - 20 * dry)];
  });
}

// Vex plating: narrow upright strips cut into plates of unequal length, with
// dark grooves, worn pale edges, sockets and bundles of thin pipes. Tiles.
function paintPlating(size, random) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#0b1513";
  pen.fillRect(0, 0, size, size);
  const unit = size / 512;
  let left = 0;
  while (left < 512) {
    let width = 10 + Math.floor(random() * random() * 62);
    if (left + width > 498) {
      width = 512 - left;
    }
    let top = 0;
    while (top < 512) {
      let height = 14 + Math.floor(random() * random() * 170);
      if (top + height > 494) {
        height = 512 - top;
      }
      let light = 0.45 + random() * 0.75;
      if (random() < 0.17) {
        // Bright metal.
        light = 1.6 + random();
      }
      pen.fillStyle = "rgb(" + Math.round(72 * light) + ", " + Math.round(90 * light) + ", " + Math.round(88 * light) + ")";
      pen.fillRect((left + 1) * unit, (top + 1) * unit, (width - 2) * unit, (height - 2) * unit);
      // The edge the light catches, worn through here and there.
      pen.fillStyle = "rgba(176, 212, 200, " + (0.15 + random() * 0.5) + ")";
      pen.fillRect((left + 1) * unit, (top + 1) * unit, (width - 2) * (0.3 + random() * 0.7) * unit, 1.5 * unit);
      pen.fillRect((left + 1) * unit, (top + 1) * unit, 1.2 * unit, (height - 2) * (0.2 + random() * 0.8) * unit);
      if (random() < 0.45 && width > 16) {
        const pipes = Math.floor(width / 6);
        for (let pipe = 0; pipe < pipes; pipe += 1) {
          pen.fillStyle = "rgba(5, 12, 11, 0.75)";
          pen.fillRect((left + 3 + pipe * 6) * unit, (top + 5) * unit, 2.4 * unit, (height - 10) * (0.5 + random() * 0.5) * unit);
        }
      } else if (width > 14 && height > 20) {
        pen.fillStyle = "rgba(6, 14, 13, 0.8)";
        pen.fillRect((left + width * 0.25) * unit, (top + height * (0.2 + random() * 0.3)) * unit, width * 0.45 * unit, Math.min(26, height * 0.4) * unit);
        pen.fillStyle = "rgba(150, 190, 178, 0.35)";
        pen.fillRect((left + width * 0.25) * unit, (top + height * 0.8) * unit, width * 0.5 * unit, 2 * unit);
      }
      top = top + height;
    }
    left = left + width;
  }
  // Where the machine comes apart: crowds of short upright dashes of light.
  for (let crowd = 0; crowd < 26; crowd += 1) {
    const middleX = random() * 512;
    const middleY = random() * 512;
    for (let dash = 0; dash < 46; dash += 1) {
      const light = 0.72 + random() * 0.28;
      const dashX = Math.floor((middleX + (random() + random() - 1) * 46 + 512) % 512);
      const dashY = (middleY + (random() + random() - 1) * 70 + 512) % 512;
      pen.fillStyle = "rgb(" + Math.round(222 * light) + ", " + Math.round(236 * light) + ", " + Math.round(255 * light) + ")";
      pen.fillRect(dashX * unit, dashY * unit, (1.4 + random() * 2.4) * unit, (4 + random() * random() * 34) * unit);
    }
  }
  for (let fleck = 0; fleck < 900; fleck += 1) {
    const light = 90 + Math.round(random() * 120);
    pen.fillStyle = "rgba(" + Math.round(light * 0.8) + ", " + light + ", " + Math.round(light * 0.92) + ", " + random() * 0.4 + ")";
    pen.fillRect(random() * size, random() * size, (1 + random() * 4) * unit, (1 + random() * 3) * unit);
  }
  return canvas;
}

// The old pale stone: nearly smooth, blotched, with fine scratches, pits and
// blue-green stains that ran down it. Tiles.
async function paintPale(size, random, breathe) {
  const broad = noiseCells(random, 4, 4);
  const blotches = noiseCells(random, 13, 17);
  const runs = noiseCells(random, 42, 3);
  const scratches = noiseCells(random, 130, 26);
  const grit = noiseCells(random, 210, 210);
  const pits = noiseCells(random, 60, 60);
  return paintPixels(size, breathe, function paleAt(across, down) {
    const bend = tilingNoise(broad, across, down);
    let light = 0.62 + 0.24 * (bend - 0.5) + 0.2 * (tilingNoise(blotches, across + bend * 0.1, down) - 0.5) + 0.1 * (tilingNoise(scratches, across + down, down) - 0.5) + 0.08 * (tilingNoise(grit, across, down) - 0.5);
    const pit = Math.max(0, tilingNoise(pits, across, down) - 0.8) * 4;
    light = Math.min(1, Math.max(0, light - pit * 0.3));
    const stain = Math.max(0, tilingNoise(runs, across, down) + bend * 0.7 - 1.02) * 1.3;
    return [(44 + light * 190) * (1 - 0.6 * Math.min(1, stain)), (56 + light * 184) * (1 - 0.36 * Math.min(1, stain)), (60 + light * 180) * (1 - 0.38 * Math.min(1, stain))];
  });
}

// Wraps a canvas as a tiling texture.
function tiling(THREE, canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Paints rock, plating, moss and pale stone, in this order.
export async function paintSurfaces(THREE, quality, random, breathe) {
  let size = 1024;
  if (quality === "medium") {
    size = 512;
  } else if (quality === "low") {
    size = 256;
  }
  const rock = tiling(THREE, await paintRock(size, random, breathe));
  await breathe();
  const plating = tiling(THREE, paintPlating(size, random));
  await breathe();
  const moss = tiling(THREE, await paintMoss(Math.min(size, 512), random, breathe));
  await breathe();
  const pale = tiling(THREE, await paintPale(size, random, breathe));
  return [rock, plating, moss, pale];
}

/* ------------------------------------------------------------------ */
/* The garden's material                                                */
/* ------------------------------------------------------------------ */

// The material of every cliff, spire, island and Vex machine out here. Each
// corner has `surface`: two places on its picture and a surfaceCode. Moss lies
// ragged on what faces up. Up close a finer layer of the same picture shows,
// and from far off broad patches; the air is thinner than the pond's, and mist
// stands on the milk at the foot of things. The fourth part of `surface` says
// how sharply rock is cut into facets, and how broken pale stone is: past 0.5 its skin is off along a ragged line and
// the rubble inside shows. With `isBroken` it is then gone altogether, and the
// machine behind it shows. `wetness` is live, 0 to 1.
export function makeGardenMaterial(THREE, { surfaces, quality, wetness, isBroken }) {
  // Matt at every quality: with the bright sky behind them, shiny edges glare.
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.userData.surfaces = surfaces;
  let tornEnd = "";
  if (isBroken) {
    tornEnd = [
      "  if (gardenTorn > 0.62) {",
      "    discard;",
      "  }",
      "  if (!gl_FrontFacing) {",
      "    gardenBase *= 0.16;",
      "  }",
    ].join("\n");
  }
  let bump = [];
  if (quality !== "low") {
    bump = [
      "#include <normal_fragment_maps>",
      "if (gardenIsRock) {",
      "  // Rock breaks in flat facets, each with an edge.",
      "  vec3 gardenFacet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));",
      "  gardenFacet *= sign(dot(gardenFacet, normal) + 0.0001);",
      "  normal = normalize(mix(normal, gardenFacet, gardenPlace.w));",
      "}",
      "// The picture's own light and dark as a low relief.",
      "vec3 gardenSideX = dFdx(-vViewPosition);",
      "vec3 gardenSideY = dFdy(-vViewPosition);",
      "vec3 gardenAcross = cross(gardenSideY, normal);",
      "vec3 gardenAlong = cross(normal, gardenSideX);",
      "float gardenFlat = dot(gardenSideX, gardenAcross);",
      "vec3 gardenSlope = sign(gardenFlat) * (dFdx(gardenRelief) * gardenAcross + dFdy(gardenRelief) * gardenAlong);",
      "// Never steeper than about 45 degrees, or edges turned to the light glare.",
      "gardenSlope *= min(1.0, 0.8 * abs(gardenFlat) / max(length(gardenSlope), 0.0000001));",
      "normal = normalize(max(abs(gardenFlat), 0.000001) * normal - gardenSlope);",
    ];
  } else {
    bump = ["#include <normal_fragment_maps>"];
  }
  material.onBeforeCompile = function addGarden(shader) {
    Object.assign(shader.uniforms, { gardenRock: { value: surfaces[0] }, gardenPlating: { value: surfaces[1] }, gardenMoss: { value: surfaces[2] }, gardenPale: { value: surfaces[3] }, gardenWetness: wetness });
    shader.vertexShader = "attribute vec4 surface;\nvarying vec4 gardenPlace;\nvarying vec3 gardenWorld;\nvarying float gardenUp;\nvarying vec3 gardenNormal;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "gardenPlace = surface;",
      "gardenWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      "gardenUp = normal.y;",
      "gardenNormal = normal;",
    ].join("\n"));
    shader.fragmentShader = [
      "varying vec4 gardenPlace;",
      "varying vec3 gardenWorld;",
      "varying float gardenUp;",
      "varying vec3 gardenNormal;",
      "uniform sampler2D gardenRock;",
      "uniform sampler2D gardenPlating;",
      "uniform sampler2D gardenMoss;",
      "uniform sampler2D gardenPale;",
      "uniform float gardenWetness;",
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "float gardenAway = length(cameraPosition - gardenWorld);",
        "float gardenNear = 1.0 - smoothstep(6.0, 52.0, gardenAway);",
        "bool gardenIsRock = gardenPlace.z < 0.99;",
        "vec2 gardenX = dFdx(gardenPlace.xy);",
        "vec2 gardenY = dFdy(gardenPlace.xy);",
        "vec3 gardenWay = abs(gardenNormal);",
        "vec3 gardenStepX = dFdx(gardenWorld);",
        "vec3 gardenStepY = dFdy(gardenWorld);",
        "vec2 gardenSkin = gardenWorld.xy;",
        "vec2 gardenSkinX = gardenStepX.xy;",
        "vec2 gardenSkinY = gardenStepY.xy;",
        "if (gardenWay.y > max(gardenWay.x, gardenWay.z)) {",
        "  gardenSkin = gardenWorld.xz;",
        "  gardenSkinX = gardenStepX.xz;",
        "  gardenSkinY = gardenStepY.xz;",
        "} else if (gardenWay.x > gardenWay.z) {",
        "  gardenSkin = gardenWorld.zy;",
        "  gardenSkinX = gardenStepX.zy;",
        "  gardenSkinY = gardenStepY.zy;",
        "}",
        "vec2 gardenGround = gardenSkin;",
        "gardenSkin *= 0.27;",
        "gardenSkinX *= 0.27;",
        "gardenSkinY *= 0.27;",
        "vec3 gardenBase;",
        "float gardenGlint = 0.0;",
        "float gardenFine;",
        "if (gardenIsRock) {",
        "  gardenBase = textureGrad(gardenRock, gardenPlace.xy, gardenX, gardenY).rgb;",
        "  gardenFine = textureGrad(gardenRock, gardenPlace.xy * 4.7 + 0.31, gardenX * 4.7, gardenY * 4.7).g;",
        "} else if (gardenPlace.z > 1.99) {",
        "  // The stone's picture comes from the side each face turns to, so that worn",
        "  // edges don't pull it out of shape.",
        "  gardenBase = textureGrad(gardenPale, gardenSkin, gardenSkinX, gardenSkinY).rgb;",
        "  gardenFine = textureGrad(gardenPale, gardenSkin * 4.3 + 0.17, gardenSkinX * 4.3, gardenSkinY * 4.3).g * 0.72;",
        "} else {",
        "  gardenBase = textureGrad(gardenPlating, gardenPlace.xy, gardenX, gardenY).rgb;",
        "  gardenFine = textureGrad(gardenPlating, gardenPlace.xy * 3.0 + 0.27, gardenX * 3.0, gardenY * 3.0).g * 2.6;",
        "}",
        "if (!gardenIsRock && gardenPlace.z < 1.99) {",
        "  gardenGlint = smoothstep(0.42, 0.8, gardenBase.b);",
        "}",
        "if (gardenIsRock && gardenAway < 18.0) {",
        "  // Right in front of it: grain, small cracks and pits, 2 m to a picture.",
        "  float gardenGrain = texture2D(gardenRock, gardenGround * vec2(0.52, 0.27) + 0.11).g * 0.6 + texture2D(gardenPale, gardenGround * 0.9).g * 0.4;",
        "  gardenFine = mix(gardenFine, gardenFine * (0.2 + 1.9 * gardenGrain), 1.0 - smoothstep(5.0, 18.0, gardenAway));",
        "}",
        "gardenBase *= mix(1.0, 0.45 + 1.5 * gardenFine, gardenNear * 0.75);",
        "if (gardenPlace.z > 1.99 && gardenPlace.w > 0.0005) {",
        "  float gardenChew = smoothstep(0.03, 0.34, textureGrad(gardenMoss, gardenSkin * 0.62 + 0.2, gardenSkinX * 0.62, gardenSkinY * 0.62).g);",
        "  float gardenCrumb = smoothstep(0.03, 0.34, textureGrad(gardenMoss, gardenSkin * 2.9, gardenSkinX * 2.9, gardenSkinY * 2.9).g);",
        "  float gardenTorn = gardenPlace.w + (gardenChew - 0.42) * 0.34 + (gardenCrumb - 0.42) * 0.05;",
        tornEnd,
        "  // Broken stone: rough and darker, with a pale lip where the skin ends.",
        "  vec3 gardenInside = vec3(0.1, 0.115, 0.11) * (0.5 + 0.9 * gardenCrumb) * (0.6 + 0.7 * gardenChew);",
        "  gardenBase *= 1.0 + 0.5 * smoothstep(0.44, 0.48, gardenTorn);",
        "  gardenBase = mix(gardenBase, gardenInside, smoothstep(0.49, 0.52, gardenTorn));",
        "}",
        "vec3 gardenBroad = texture2D(gardenMoss, gardenWorld.xz * 0.017 + gardenWorld.y * vec2(0.013, 0.021)).rgb;",
        "if (gardenIsRock) {",
        "  // Along the cliff's own skin, so that the patches aren't pulled aslant.",
        "  gardenBroad = textureGrad(gardenMoss, gardenPlace.xy * 0.27, gardenX * 0.27, gardenY * 0.27).rgb;",
        "}",
        "gardenBase *= 0.72 + 1.3 * gardenBroad.g;",
        "// The relief comes from a softer copy of the picture, or its grain would",
        "// sparkle.",
        "float gardenSoft = max(log2(max(1.0, max(length(gardenX), length(gardenY)) * float(textureSize(gardenRock, 0).x))) + 1.4, 2.0);",
        "float gardenRelief = textureLod(gardenPale, gardenSkin, gardenSoft).g * 0.05;",
        "if (gardenIsRock) {",
        "  gardenRelief = textureLod(gardenRock, gardenPlace.xy, gardenSoft).g * 0.09;",
        "} else if (gardenPlace.z < 1.99) {",
        "  gardenRelief = textureLod(gardenPlating, gardenPlace.xy, gardenSoft).g * 0.09;",
        "}",
        "gardenRelief *= 1.0 - smoothstep(14.0, 50.0, gardenAway);",
        "if (gardenIsRock) {",
        "  // The great folds, as if the rock had run down: seen from far off too.",
        "  float gardenFold = textureLod(gardenRock, gardenPlace.xy * vec2(0.17, 0.09) + 0.37, max(gardenSoft - 1.6, 2.2)).g;",
        "  gardenRelief += gardenFold * 1.6 * smoothstep(0.1, 0.5, 1.0 - abs(gardenUp));",
        "  gardenBase *= 0.36 + 1.24 * smoothstep(0.16, 0.5, gardenFold);",
        "}",
        "float gardenAmount = max(0.0, fract(gardenPlace.z) - 0.012) / 0.95;",
        "vec3 gardenTuft = texture2D(gardenMoss, gardenGround * 0.23).rgb;",
        "gardenTuft *= mix(1.0, 0.45 + 2.6 * texture2D(gardenMoss, gardenGround * 1.3).g, gardenNear);",
        "gardenTuft = mix(gardenTuft, gardenBroad * 0.95, 0.6 * smoothstep(34.0, 105.0, gardenAway));",
        "float gardenCover = gardenAmount * 1.12 + (gardenTuft.g - 0.2) * 0.9 + (gardenBroad.g - 0.24) * 1.1 + (gardenUp - 0.5) * 0.36 * gardenAmount;",
        "gardenCover = smoothstep(0.5, 0.74, gardenCover) * step(0.004, gardenAmount);",
        "vec3 gardenGreen = gardenTuft * mix(vec3(0.86, 0.94, 0.82), vec3(1.5, 1.16, 0.76), smoothstep(0.12, 0.42, gardenBroad.g));",
        "gardenGreen = mix(vec3(dot(gardenGreen, vec3(0.3, 0.6, 0.1))) * vec3(0.8, 1.05, 0.92), gardenGreen, 0.72);",
        "float gardenLight = dot(vColor.rgb, vec3(0.34));",
        "vec3 gardenColour = mix(gardenBase * vColor.rgb, gardenGreen * mix(vec3(1.0), vColor.rgb / max(gardenLight, 0.01), 0.7) * min(1.3, 0.22 + 1.35 * gardenLight), gardenCover);",
        "// Wet where the milk laps at it, and all over in the rain.",
        "gardenColour *= 0.42 + 0.58 * smoothstep(-0.2, 0.7, gardenWorld.y);",
        "gardenColour *= 1.0 - 0.3 * gardenWetness;",
        "diffuseColor.rgb *= gardenColour;",
      ].join("\n"))
      .replace("#include <color_fragment>", "")
      .replace("#include <normal_fragment_maps>", bump.join("\n"))
      .replace("#include <fog_fragment>", [
        "// The sky and the milk throw some light into every shadow.",
        "gl_FragColor.rgb += (gardenColour + 0.2) * vec3(0.09, 0.125, 0.13) * (1.0 - smoothstep(0.0, 0.12, gl_FragColor.g));",
        "gl_FragColor.rgb += vColor.rgb * vec3(0.5, 0.6, 0.76) * gardenGlint * (1.0 - gardenCover);",
        "#ifdef USE_FOG",
        "  float gardenDepth = fogDensity * vFogDepth * 0.78;",
        "  float gardenFog = min(1.0 - exp(-gardenDepth * gardenDepth), 0.86);",
        "  // The mist on the milk.",
        "  float gardenMist = 0.8 * exp(-max(gardenWorld.y + 0.2, 0.0) / 5.5) * smoothstep(20.0, 110.0, vFogDepth * fogDensity / 0.0085);",
        "  // Bluer and paler toward the bright side of the sky, which rain puts out.",
        "  vec3 gardenAir = mix(fogColor, vec3(0.2, 0.25, 0.29) * (1.0 - 0.62 * gardenWetness), 0.7 * smoothstep(-0.2, 0.9, (gardenWorld.z - cameraPosition.z) / gardenAway));",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, gardenAir, gardenFog);",
        "  vec3 gardenLow = gardenAir * 1.35 + vec3(0.02, 0.025, 0.035);",
        "  // Rust-coloured haze low at the foot of the dark wall.",
        "  float gardenRust = smoothstep(56.0, 74.0, gardenWorld.x) * smoothstep(-96.0, -60.0, gardenWorld.z) * smoothstep(30.0, -16.0, gardenWorld.z);",
        "  gardenLow = mix(gardenLow, vec3(0.3, 0.12, 0.08), 0.55 * gardenRust);",
        "  gl_FragColor.rgb = mix(gl_FragColor.rgb, gardenLow, gardenMist);",
        "#endif",
      ].join("\n"));
  };
  let kind = "relief";
  if (quality === "low") {
    kind = "flat";
  }
  if (isBroken) {
    kind = kind + "-broken";
  }
  material.customProgramCacheKey = function cacheKey() {
    return "explore-garden-" + kind;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Leaves                                                               */
/* ------------------------------------------------------------------ */

// Where each kind is on the leaves' picture: [left, bottom], each half as wide
// and high as the picture.
export const LEAF_CORNERS = { ivy: [0, 0.5], blossom: [0.5, 0.5], vine: [0, 0], fern: [0.5, 0] };

// One ivy leaf with five points, drawn at a place on the picture.
function drawIvyLeaf(pen, pointX, pointY, size, turn, light) {
  pen.save();
  pen.translate(pointX, pointY);
  pen.rotate(turn);
  const fill = pen.createLinearGradient(-size, -size, size, size);
  fill.addColorStop(0, "rgb(" + Math.round(66 * light) + ", " + Math.round(96 * light) + ", " + Math.round(52 * light) + ")");
  fill.addColorStop(1, "rgb(" + Math.round(34 * light) + ", " + Math.round(58 * light) + ", " + Math.round(36 * light) + ")");
  pen.fillStyle = fill;
  pen.beginPath();
  pen.moveTo(0, size);
  for (const corner of [[0.35, 0.5], [0.95, 0.42], [0.55, 0], [0.72, -0.52], [0.24, -0.4], [0, -1], [-0.24, -0.4], [-0.72, -0.52], [-0.55, 0], [-0.95, 0.42], [-0.35, 0.5]]) {
    pen.lineTo(corner[0] * size, corner[1] * size);
  }
  pen.closePath();
  pen.fill();
  pen.strokeStyle = "rgba(140, 168, 118, 0.45)";
  pen.lineWidth = Math.max(1, size * 0.06);
  for (const tip of [[0, -0.85], [0.62, -0.4], [-0.62, -0.4], [0.8, 0.36], [-0.8, 0.36]]) {
    pen.beginPath();
    pen.moveTo(0, size * 0.6);
    pen.lineTo(tip[0] * size, tip[1] * size);
    pen.stroke();
  }
  pen.restore();
}

// Paints the leaves' picture: a mat of ivy, a spray of pale blossom, hanging
// vines and a fern.
export function paintLeaves(THREE, quality, random) {
  let size = 512;
  if (quality === "high") {
    size = 1024;
  } else if (quality === "low") {
    size = 256;
  }
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const half = size / 2;
  for (let leaf = 0; leaf < 34; leaf += 1) {
    const heading = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * half * 0.36;
    drawIvyLeaf(pen, half / 2 + Math.cos(heading) * away, half / 2 + Math.sin(heading) * away, half * (0.07 + random() * 0.045), random() * 6.3, 0.6 + (leaf / 34) * 0.9);
  }
  // The blossom: thin twigs under many small five-petalled flowers.
  pen.strokeStyle = "#1a2124";
  pen.lineWidth = size * 0.004;
  for (let twig = 0; twig < 9; twig += 1) {
    const heading = random() * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(half * 1.5, half * 0.5);
    pen.lineTo(half * 1.5 + Math.cos(heading) * half * 0.38, half * 0.5 + Math.sin(heading) * half * 0.38);
    pen.stroke();
  }
  for (let flower = 0; flower < 260; flower += 1) {
    const heading = random() * Math.PI * 2;
    const away = Math.pow(random(), 0.6) * half * 0.42;
    const pointX = half * 1.5 + Math.cos(heading) * away;
    const pointY = half * 0.5 + Math.sin(heading) * away;
    const light = 0.62 + random() * 0.42;
    pen.fillStyle = "rgb(" + Math.min(255, Math.round(196 * light)) + ", " + Math.min(255, Math.round(214 * light)) + ", " + Math.min(255, Math.round(240 * light)) + ")";
    for (let petal = 0; petal < 5; petal += 1) {
      const turn = (petal / 5) * Math.PI * 2 + flower;
      pen.beginPath();
      pen.arc(pointX + Math.cos(turn) * half * 0.011, pointY + Math.sin(turn) * half * 0.011, half * 0.0094, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = "rgb(112, 104, 128)";
    pen.beginPath();
    pen.arc(pointX, pointY, half * 0.0045, 0, Math.PI * 2);
    pen.fill();
  }
  // Vines: wavering strands of small leaves, the picture's top is their root.
  for (let strand = 0; strand < 9; strand += 1) {
    let pointX = half * (0.08 + strand * 0.105);
    const end = half * (0.45 + random() * 0.52);
    for (let down = half * 0.01; down < end; down += half * 0.022) {
      pointX = pointX + (random() - 0.5) * half * 0.018;
      const light = 0.6 + random() * 0.7;
      pen.fillStyle = "rgb(" + Math.round(104 * light) + ", " + Math.round(132 * light) + ", " + Math.round(58 * light) + ")";
      pen.beginPath();
      pen.ellipse(pointX + (random() - 0.5) * half * 0.04, half + down, half * 0.03 * (1 - 0.5 * (down / end)), half * 0.014, random() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // The fern: a rib with pairs of narrow leaves.
  for (let pair = 0; pair < 24; pair += 1) {
    const along = pair / 24;
    const pointY = size - half * (0.03 + along * 0.92);
    const reach = half * 0.4 * Math.sin(Math.PI * Math.pow(0.12 + along * 0.86, 0.8)) + 2;
    for (const side of [-1, 1]) {
      const light = 0.7 + random() * 0.5;
      pen.fillStyle = "rgb(" + Math.round(84 * light) + ", " + Math.round(126 * light) + ", " + Math.round(60 * light) + ")";
      pen.beginPath();
      pen.moveTo(half * 1.5, pointY + half * 0.02);
      pen.quadraticCurveTo(half * 1.5 + side * reach * 0.5, pointY - half * 0.06, half * 1.5 + side * reach, pointY - half * 0.1);
      pen.quadraticCurveTo(half * 1.5 + side * reach * 0.5, pointY + half * 0.01, half * 1.5, pointY - half * 0.02);
      pen.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Lights                                                               */
/* ------------------------------------------------------------------ */

// Paints a tuft of grass: many thin blades that lean every way, dark at the
// root. The picture is twice as wide as high.
export function paintGrass(THREE, quality, random) {
  let high = 256;
  if (quality === "low") {
    high = 128;
  }
  const canvas = document.createElement("canvas");
  canvas.width = high * 2;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  for (let blade = 0; blade < 92; blade += 1) {
    const root = high * (0.3 + random() * 1.4);
    const tall = high * (0.35 + random() * 0.6);
    const lean = (random() - 0.5) * high * 0.8;
    const wide = high * (0.011 + random() * 0.013);
    const light = 0.55 + random() * 0.6;
    const fill = pen.createLinearGradient(0, high, 0, high - tall);
    fill.addColorStop(0, "rgb(" + Math.round(62 * light) + ", " + Math.round(88 * light) + ", " + Math.round(56 * light) + ")");
    fill.addColorStop(1, "rgb(" + Math.round(150 * light) + ", " + Math.round(178 * light) + ", " + Math.round(124 * light) + ")");
    pen.fillStyle = fill;
    pen.beginPath();
    pen.moveTo(root - wide, high);
    pen.quadraticCurveTo(root + lean * 0.2 - wide, high - tall * 0.65, root + lean, high - tall);
    pen.quadraticCurveTo(root + lean * 0.2 + wide, high - tall * 0.6, root + wide, high);
    pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

// How many metres of curtain one half of the drips' picture shows, both ways.
export const DRIP_METRES = 5.2;

// Paints what hangs out of the broken stones: dark strips of machine side by
// side, torn off at different lengths, with crowds of short bright upright
// dashes on them. The left half's dashes are blue-white, the right half's burnt
// orange. See-through where nothing hangs.
export function paintDrips(THREE, quality, random) {
  let size = 512;
  if (quality === "high") {
    size = 768;
  } else if (quality === "low") {
    size = 256;
  }
  const canvas = document.createElement("canvas");
  canvas.width = size * 2;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const unit = size / 512;
  for (const half of [0, 1]) {
    const start = half * 512;
    // Broad strips far back, then narrow ones over them.
    for (const [narrowest, widest, longest, light] of [[26, 74, 330, 0.55], [9, 34, 400, 0.85], [4, 13, 500, 1.15]]) {
      let left = 0;
      while (left < 512) {
        const wide = Math.min(512 - left, narrowest + random() * (widest - narrowest));
        const bay = 0.5 + 0.5 * Math.sin(left * 0.021 + half * 2 + 1);
        const long = longest * (0.42 + 0.34 * bay + 0.24 * random());
        if (random() < 0.8) {
          let down = 0;
          while (down < long) {
            const high = Math.min(long - down, 12 + random() * 90);
            const shade = light * (0.5 + random() * 0.9);
            pen.fillStyle = "rgb(" + Math.round(24 * shade) + ", " + Math.round(38 * shade) + ", " + Math.round(38 * shade) + ")";
            pen.fillRect((start + left) * unit, down * unit, Math.max(1, wide * unit), high * unit);
            pen.fillStyle = "rgb(" + Math.round(62 * shade) + ", " + Math.round(88 * shade) + ", " + Math.round(82 * shade) + ")";
            pen.fillRect((start + left) * unit, down * unit, Math.max(1, wide * unit * 0.8), Math.max(1, 1.6 * unit));
            pen.fillRect((start + left) * unit, down * unit, Math.max(1, 1.2 * unit), high * unit * random());
            down = down + high;
          }
        }
        left = left + wide;
      }
    }
    // The dashes run down in streams, each on a line of its own.
    for (let stream = 0; stream < 46; stream += 1) {
      const left = random() * 500;
      const bay = 0.5 + 0.5 * Math.sin(left * 0.021 + half * 2 + 1);
      const from = random() * 200;
      const to = Math.min(508, from + 60 + random() * 330 * (0.35 + 0.65 * bay));
      const lines = 1 + Math.floor(random() * 4);
      for (let line = 0; line < lines; line += 1) {
        let down = from + random() * 40;
        while (down < to) {
          const high = 3 + random() * random() * 34;
          const light = 0.55 + random() * 0.45;
          if (random() < 0.66) {
            if (half === 0) {
              pen.fillStyle = "rgb(" + Math.round(212 * light) + ", " + Math.round(226 * light) + ", " + Math.round(255 * light) + ")";
            } else {
              pen.fillStyle = "rgb(" + Math.round(246 * light) + ", " + Math.round(112 * light * light) + ", " + Math.round(58 * light * light) + ")";
            }
            pen.fillRect(Math.round((start + left + line * 5) * unit), Math.round(down * unit), Math.max(1, Math.round((2.4 + random() * 1.8) * unit)), Math.max(1, Math.round(high * unit)));
          }
          down = down + high + 2 + random() * 12;
        }
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The material of those curtains: they shine by themselves, and are cut out
// sharply.
export function makeDripMaterial(THREE, picture) {
  return new THREE.MeshBasicMaterial({ map: picture, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
}

// The material of the Vex's pixel shards: unlit slivers that flicker. `phase`
// is each one's own: its whole part is unused, its fraction shifts the beat.
export function makeShardMaterial(THREE, clock) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function addFlicker(shader) {
    shader.uniforms.shardClock = clock;
    shader.vertexShader = "attribute float phase;\nuniform float shardClock;\n" + shader.vertexShader.replace("#include <color_vertex>", [
      "#include <color_vertex>",
      "float shardBeat = sin(shardClock * (0.5 + fract(phase * 7.0)) + phase * 40.0);",
      "vColor.rgb *= 0.78 + 0.3 * shardBeat;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-garden-shards";
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* The sky behind, and the milk all round                               */
/* ------------------------------------------------------------------ */

// The sky's added lines: away from the Mind it is slate blue, with a great lit
// bank of cream cloud, a few glowing dots, faint beams and a thin crescent
// planet over the end of the dark wall.
//
// How much of a place in the sky they cover goes by its whole direction, not by
// its heading alone: every heading meets straight overhead, and the clouds would
// stop there in a line. So they reach over the top and end high in front.
const CLOUD_SHARE = "smoothstep(-0.35, 0.62, dot(direction, vec3(0.1, 0.9, 0.995)))";
const CLOUD_LINES = [
  "  float gardenBack = " + CLOUD_SHARE + ";",
  "  if (gardenBack > 0.0 && up > -0.05) {",
  "    float dimmed = 1.0 - 0.75 * overcast;",
  "    vec3 slate = mix(vec3(0.05, 0.098, 0.135), vec3(0.02, 0.034, 0.05), smoothstep(0.0, 0.75, above));",
  "    // The clouds lie on a dome seen from its foot. That way they keep their",
  "    // size down to the horizon and don't run together overhead.",
  "    vec2 dome = direction.xz / (1.0 + max(up, -0.05)) * 2.1;",
  "    vec2 swirl = vec2(fractalNoise(dome * 1.1 + 3.0), fractalNoise(dome * 1.1 + 8.6));",
  "    float heap = fractalNoise(dome * 1.35 + swirl * 1.6 + vec2(time * 0.0016, 0.0));",
  "    float wisp = fractalNoise(dome * vec2(5.6, 6.4) + swirl * 1.9);",
  "    float bank = smoothstep(0.34, 0.66, heap * 0.62 + wisp * 0.46);",
  "    vec3 lightWay = normalize(vec3(-0.2, 0.52, 0.86));",
  "    float around = max(dot(direction, lightWay), 0.0);",
  "    float lamp = pow(around, 9.0) * 0.25 + pow(around, 26.0) * 1.15;",
  "    vec3 cream = vec3(0.86, 0.83, 0.74);",
  "    vec3 cloudColour = mix(vec3(0.045, 0.062, 0.074), cream, clamp(lamp * (0.25 + 1.15 * bank), 0.0, 1.25));",
  "    cloudColour = mix(cloudColour, cloudColour * vec3(1.25, 0.86, 0.74), 0.5 * smoothstep(0.5, 0.75, swirl.x));",
  "    // Dark rags in front of the lit bank.",
  "    float rag = smoothstep(0.52, 0.7, fractalNoise(dome * vec2(3.4, 5.4) + swirl.yx * 3.1 + 21.0));",
  "    cloudColour *= 1.0 - 0.62 * rag;",
  "    vec3 behind = mix(slate, cloudColour, clamp(0.25 + bank * 0.85, 0.0, 1.0) * smoothstep(0.02, 0.16, up + 0.08 * swirl.y));",
  "    behind += cream * pow(around, 3.0) * 0.1;",
  "    // Beams that fan down from the light.",
  "    float turn = atan(direction.x - lightWay.x * 1.0, 1.2 - up);",
  "    behind += vec3(0.05, 0.066, 0.076) * smoothstep(0.52, 0.8, noise(vec2(turn * 13.0, 2.0))) * smoothstep(0.7, 0.12, up) * pow(around, 2.0);",
  "    for (int dot0 = 0; dot0 < 6; dot0++) {",
  "      float number = float(dot0);",
  "      vec2 spot = vec2(-0.36 + 0.93 * hash(vec2(number, 4.1)), 0.42 + 0.62 * hash(vec2(number, 9.7)));",
  "      vec3 gap = direction - vec3(sin(spot.x) * cos(spot.y), sin(spot.y), cos(spot.x) * cos(spot.y));",
  "      float away = dot(gap, gap);",
  "      float size = 0.00003 + 0.00012 * hash(vec2(number, 1.3));",
  "      behind += vec3(1.0, 0.93, 0.72) * (0.9 * exp(-away / size) + 0.09 * exp(-away / (size * 22.0)));",
  "    }",
  "    // The planet: a dark ball with one lit rim.",
  "    vec3 ball = normalize(vec3(0.74, 0.5, 0.52));",
  "    float offset = acos(clamp(dot(direction, ball), -1.0, 1.0)) / 0.044;",
  "    if (offset < 1.0) {",
  "      vec3 planetUp = normalize(vec3(0.0, 1.0, 0.0) - ball * ball.y);",
  "      vec3 planetSide = cross(planetUp, ball);",
  "      vec3 bulge = normalize(vec3(dot(direction, planetSide), dot(direction, planetUp), 0.044 * sqrt(1.0 - offset * offset)));",
  "      float day = max(dot(bulge, normalize(vec3(0.72, 0.62, -0.3))), 0.0);",
  "      behind = mix(behind, behind * 0.72 + vec3(0.3, 0.42, 0.56) * smoothstep(0.62, 1.0, day), smoothstep(1.0, 0.94, offset));",
  "    }",
  "    colour = mix(colour, behind * 0.86 * dimmed, gardenBack);",
  "  }",
];

// Puts the cloud sky behind you into this world's own copy of the pond's sky.
export function paintSkyBehind(pond) {
  const material = pond.sky.mesh.material;
  const mark = "  // Lightning: the whole sky lit for an instant";
  if (!material.fragmentShader.includes(mark) || material.fragmentShader.includes("gardenBack")) {
    return;
  }
  material.fragmentShader = material.fragmentShader
    .replace(mark, CLOUD_LINES.join("\n") + "\n" + mark)
    .replace("  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeColour, 1.0)).rgb, hazeAmount);", [
      "  float gardenSide = " + CLOUD_SHARE + ";",
      "  vec3 gardenHaze = mix(linearToOutputTexel(vec4(hazeColour, 1.0)).rgb, vec3(0.25, 0.32, 0.36), 0.72 * gardenSide * smoothstep(0.0, 0.16, up) * (1.0 - 0.5 * overcast));",
      "  gl_FragColor.rgb = mix(gl_FragColor.rgb, gardenHaze, hazeAmount * mix(1.0, 0.8, gardenSide));",
    ].join("\n"));
  material.needsUpdate = true;
}

// The milk's shaders know a lake with a shore. Here the milk goes on all round
// the slab floor, so they only keep the beach right in front of the start.
function milkEverywhere(source) {
  return source
    .replace("  return min(oval, near) - join * join *", [
      "  float openMilk = smoothstep(9.0, 20.0, abs(point.x)) * 40.0 + smoothstep(3.6, 7.0, point.y) * (90.0 + 2.0 * abs(point.y));",
      "  return max(min(near, 60.0), -8.0) + openMilk + 0.0 * join *",
    ].join("\n"))
    .replace("    body = mix(body, uSheenColour, smoothstep(0.52, 0.85, swirl) * uSheenAmount);", [
      "    // Seen from the air it is marbled: long pale swirls through grey-blue.",
      "    vec2 bend = vec2(waterNoise(point * 0.055 + uWaterTime * 0.006), waterNoise(point * 0.055 + 31.0 - uWaterTime * 0.005));",
      "    float pool = waterNoise(point * 0.13 + bend * 4.2);",
      "    float vein = 1.0 - abs(waterNoise(point * vec2(0.24, 0.31) + bend * 7.5) * 2.0 - 1.0);",
      "    float marble = smoothstep(0.3, 1.08, pool * 0.5 + vein * 0.42 + swirl * 0.24);",
      "    body = mix(body * 1.08, uSheenColour, marble * min(0.66, uSheenAmount));",
      "    // Close to, it is a darker lavender with fine ripples; only far off does it glow.",
      "    float closeBy = 1.0 - smoothstep(14.0, 70.0, distanceToCamera);",
      "    float ribs = waterNoise(vec2(point.x * 0.9 + point.y * 2.6, point.y * 0.5 - point.x * 0.3) * 1.5 + bend * 3.0 + uWaterTime * 0.12);",
      "    body *= mix(vec3(1.0), vec3(0.58, 0.61, 0.74) * (0.82 + 0.36 * ribs), closeBy);",
    ].join("\n"))
    .replace("    vec2 arcs = arcWeb(point * 0.62, uWaterTime * 0.11);", [
      "    vec2 arcs = arcWeb(point * 0.62, uWaterTime * 0.11);",
      "    // Out here, away from the line, long bright strokes of it run over the milk.",
      "    float openPower = smoothstep(4.0, 9.0, point.y) + smoothstep(16.0, 24.0, abs(point.x));",
      "    arcs = mix(arcs, arcWeb(point * 0.2 + 7.0, uWaterTime * 0.05) * vec2(6.5, 2.2), min(1.0, openPower));",
    ].join("\n"))
    .replace("smoothstep(-9.0, -7.5, point.y);\n}", "smoothstep(-9.0, -7.5, point.y) * (1.0 - smoothstep(3.4, 4.0, point.y));\n}");
}

// Lets the lake's milk (`mesh`, the pond's water) reach round the whole floor.
// Its materials are this world's own. True when that worked.
export function openTheMilk(mesh) {
  for (const material of mesh.material) {
    if (material.userData.isOpenMilk === true) {
      continue;
    }
    material.vertexShader = milkEverywhere(material.vertexShader);
    material.fragmentShader = milkEverywhere(material.fragmentShader);
    material.userData.isOpenMilk = true;
    material.needsUpdate = true;
  }
}
