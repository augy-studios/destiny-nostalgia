// The Leviathan stop: the ship of leviathan-shape.js in its colours and its light,
// and the rocks it is about to swallow.
//
// The ship is one mesh with one shader and no maps: mottled plates of pale gold and grey,
// a rust-red gullet full of smoke, a golden palace. It is seen from far off through a little
// dust, which hides more of it the further away a part is: that, and details too small for any
// small craft, make it look as large as it is.

import { GULLET_DEPTH, LEAN, LOWER_LIP, MAKES, PREY, SEAMS, buildShipShape } from "./leviathan-shape.js";
import { NOISE_GLSL } from "./noise.js";
import { createShapedRocks, scatterRocks, shapeFile } from "./shaped-rocks.js";

/* The paint. */

// A number as the shader language wants it.
function glslNumber(value) {
  return value.toFixed(4);
}

// The dust between the worlds swallows the ship from afar, so that it does not hang in the sky
// of other stops or lie across the map of the route. nearness() is how much of it shows, by
// the distance from the camera to its mouth (at the middle of the ship's space): all of it
// up to 175 of the flight's units, nothing from 255 on. gone() is a place outside every view.
const NEARNESS_GLSL = `
float nearness(vec3 mouth) {
  return 1.0 - smoothstep(175.0, 255.0, distance(cameraPosition, mouth));
}
vec4 gone() {
  return vec4(0.0, 0.0, 2.0, 1.0);
}
`;

// The broken world in the mouth turns slowly about an axis of its own; turnPrey() gives a
// direction from its middle after that turn, or before it for a negative angle.
const PREY_GLSL = `
const vec3 PREY = vec3(${PREY.middle.map(glslNumber).join(", ")});
vec3 turnPrey(vec3 point, float angle) {
  const vec3 axis = vec3(-0.28, 0.93, 0.238);
  return point * cos(angle) + cross(axis, point) * sin(angle) + axis * dot(axis, point) * (1.0 - cos(angle));
}
`;

// Everything is worked out in the ship's own space. The light comes from the Sun's side, but
// from higher up and from further beyond the ship than the Sun stands (KEY_SHIFT, in the
// flight's directions): as in the paintings, where a star stands over it, the ship's back
// is bright and its mouth and its near flank lie in shade.
const SHIP_VERTEX_GLSL = `
uniform float time;
attribute vec2 make;
attribute vec2 place;
uniform vec3 sunDirection;
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec2 vMake;
varying vec2 vPlace;
varying float vNearness;
const vec3 KEY_SHIFT = vec3(0.45, 1.0, -0.78);
void main() {
  mat3 toLocal = transpose(mat3(modelMatrix));
  float scaleSquared = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
  vPoint = position;
  vNormalLocal = normal;
  if (int(make.x + 0.5) == ${MAKES.rock}) {
    vPoint = PREY + turnPrey(position - PREY, time * 0.012);
    vNormalLocal = turnPrey(normal, time * 0.012);
  }
  vCamera = toLocal * (cameraPosition - modelMatrix[3].xyz) / scaleSquared;
  vSun = toLocal * normalize(sunDirection + KEY_SHIFT);
  vMake = make;
  vPlace = place;
  vNearness = nearness(modelMatrix[3].xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPoint, 1.0);
  if (vNearness <= 0.0) {
    gl_Position = gone();
  }
}
`;

const SHIP_FRAGMENT_GLSL = `
uniform float time;
uniform vec3 domeCentres[DOMES];
uniform vec3 domeSizes[DOMES];
varying vec3 vPoint;
varying vec3 vNormalLocal;
varying vec3 vCamera;
varying vec3 vSun;
varying vec2 vMake;
varying vec2 vPlace;
varying float vNearness;

const vec3 THROAT = vec3(0.0, 0.0, ${glslNumber(-GULLET_DEPTH - 0.02)});
const vec3 EMBER = vec3(1.0, 0.15, 0.016);
const vec3 GOLD = vec3(0.68, 0.425, 0.155);

float hashOf(vec2 cell, float seed) {
  return hash13(vec3(cell, seed));
}

// 1 on a line at 0, width wide and never thinner than a pixel, but paler then.
float lineAt(float away, float width, float pixel) {
  float shown = max(width, pixel);
  return (1.0 - smoothstep(shown * 0.5, shown, abs(away))) * width / shown;
}

// How far a point is inside the mouth: the height of the leaning plane across the lips over it.
float depthInMouth(vec3 point) {
  return -(point.z + ${glslNumber(LEAN)} * (point.y - ${glslNumber(LOWER_LIP)}) + 0.2 * point.x * point.x);
}

// How far it is from a point inside the mouth out through the lips, going toward "way".
float wayOut(vec3 point, vec3 way) {
  return depthInMouth(point) / max(way.z + ${glslNumber(LEAN)} * way.y, 0.02);
}

// One layer of plates of one size: x is a number from 0 to 1 for the plate at a place, y is 1 on
// the joints round it. Rows are set off against each other.
vec2 plates(vec2 place, vec2 size, float seed, float pixel) {
  float row = floor(place.y / size.y);
  float shift = hashOf(vec2(row, 1.0), seed);
  float column = floor(place.x / size.x + shift);
  vec2 inside = vec2(fract(place.x / size.x + shift), fract(place.y / size.y));
  vec2 edge = min(inside, 1.0 - inside) * size;
  float joint = max(lineAt(edge.x, 0.0012, pixel), lineAt(edge.y, 0.0012, pixel));
  return vec2(hashOf(vec2(column, row), seed + 3.0), joint);
}

// The bright and the worn plates of the hull: whole plates of three sizes change colour
// together, thickest where a cloud of noise says so. Finer noise tears the edges of the patches, so
// that they do not run in steps, and long scratches cross from plate to plate.
float mottle(vec2 place, float pixel, out float joints) {
  vec2 large = plates(place, vec2(0.052, 0.115), 2.0, pixel);
  vec2 middle = plates(place, vec2(0.0173, 0.0383), 5.0, pixel);
  float cloud = fbm(vec3(place * vec2(9.5, 3.4), 3.0));
  float torn = valueNoise(vec3(place * vec2(150.0, 46.0), 6.0)) - 0.5;
  torn += 0.6 * (valueNoise(vec3(place * vec2(420.0, 120.0), 9.0)) - 0.5) * (1.0 - smoothstep(0.0015, 0.004, pixel));
  float worn = cloud * 1.8 - 0.74 + (large.x - 0.5) * 0.2 + (middle.x - 0.5) * 0.1 + torn * 0.2;
  joints = max(large.y * 0.85, middle.y * 0.3);
  return worn;
}

// The ground of the broken world in the mouth: rows of split blocks with deep winding gaps between the
// rows and thin cracks between the blocks. Returns its height from 0 to 1 at a direction from
// its middle; "block" gets a number for each block, and "gap" how deep in a gap the place is.
float brokenGround(vec3 ball, out float block, out float gap) {
  vec3 bent = ball + 0.2 * (vec3(valueNoise(ball * 2.6), valueNoise(ball * 2.6 + 5.0), valueNoise(ball * 2.6 + 9.0)) - 0.5);
  float upward = asin(clamp(bent.y / length(bent), -1.0, 1.0)) / 0.3;
  float row = floor(upward);
  float round = max(floor(cos((row + 0.5) * 0.3) * 22.0), 3.0);
  float sideways = (atan(bent.z, bent.x) * 0.15915494 + 0.5) * round + hashOf(vec2(row, 3.0), 2.0) * 3.0;
  // No two blocks of a row are equally wide.
  sideways += 0.34 * sin(sideways * 2.1 + row * 4.0);
  float inRow = fract(upward);
  float inBlock = fract(sideways);
  block = hashOf(vec2(mod(floor(sideways), round), row * 2.0 + step(0.5, inRow)), 41.0);
  float wide = 0.06 + 0.22 * hashOf(vec2(row, 7.0), 5.0) * (0.5 + valueNoise(ball * 3.5));
  float rowEdge = min(inRow, 1.0 - inRow);
  gap = 1.0 - smoothstep(wide * 0.5, wide, rowEdge);
  gap = max(gap, 0.7 * (1.0 - smoothstep(0.03, 0.09, min(inBlock, 1.0 - inBlock))));
  gap = max(gap, 0.6 * (1.0 - smoothstep(0.015, 0.05, abs(inRow - 0.5))));
  gap = max(gap, step(0.93, block));
  float loose = valueNoise(ball * 30.0);
  return (1.0 - gap) * (0.5 + 0.5 * block) + 0.18 * loose;
}

void main() {
  // From afar the ship thins out grain by grain, so that the stars behind it show through. Only
  // darkening it would leave a black outline of it in the sky.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vNearness < 1.0 && grain >= vNearness) {
    discard;
  }
  int kind = int(vMake.x + 0.5);
  float tone = vMake.y;
  vec3 sun = normalize(vSun);
  vec3 away = vCamera - vPoint;
  float distanceAway = length(away);
  vec3 toEye = away / distanceAway;
  vec3 normal = normalize(vNormalLocal);
  float pixel = max(length(dFdx(vPoint)), length(dFdy(vPoint))) * 0.75;
  // Once round the hull is about 2.5 long.
  vec2 place = vec2((vPlace.x - 0.5) * 2.5, vPlace.y);

  vec3 albedo = GOLD;
  vec3 glow = vec3(0.0);
  float gloss = 0.35;
  float metal = 0.5;
  float open = 1.0;
  bool isInside = kind == ${MAKES.gullet} || kind == ${MAKES.throat} || kind == ${MAKES.machine} || kind == ${MAKES.tooth};

  if (kind == ${MAKES.hull} || kind == ${MAKES.dome} || kind == ${MAKES.pad}) {
    if (kind != ${MAKES.hull}) {
      place = vec2(vPoint.x * 1.3 + vPoint.y, vPoint.z);
    }
    float joints = 0.0;
    float worn = mottle(place, pixel, joints);
    // Long smears of soot run back along the hull.
    float smear = valueNoise(vec3(place.x * 46.0, place.y * 3.6, 2.0)) * 0.6 + valueNoise(vec3(place.x * 110.0, place.y * 9.0, 7.0)) * 0.4;
    float grain = valueNoise(vec3(place * 170.0, 1.0));
    vec3 grey = vec3(0.175, 0.15, 0.12);
    vec3 bronze = vec3(0.09, 0.078, 0.064);
    albedo = mix(GOLD, vec3(0.56, 0.355, 0.14), smoothstep(-0.05, 0.2, worn));
    albedo = mix(albedo, vec3(0.42, 0.265, 0.11), 0.8 * smoothstep(0.18, 0.27, worn));
    albedo = mix(albedo, grey, 0.8 * smoothstep(0.29, 0.38, worn));
    albedo = mix(albedo, bronze, 0.7 * smoothstep(0.45, 0.55, worn));
    albedo *= mix(1.0, 0.45, smoothstep(0.56, 0.8, smear) * smoothstep(0.05, 0.4, worn + 0.18));
    albedo *= 0.88 + 0.24 * mix(0.5, grain, 1.0 - smoothstep(0.003, 0.007, pixel));
    albedo *= 1.0 - 0.5 * joints;
    if (kind == ${MAKES.hull}) {
      // The rings round the hull, and the long tongue of plate behind the palace.
      float ring = max(lineAt(vPlace.y + ${glslNumber(-SEAMS[0][0])}, 0.0075, pixel), 0.6 * max(lineAt(vPlace.y + ${glslNumber(-SEAMS[1][0])}, 0.004, pixel), lineAt(vPlace.y + ${glslNumber(-SEAMS[2][0])}, 0.006, pixel)));
      float tongue = abs(vPoint.x) - mix(0.115, 0.05, clamp(-vPlace.y / 0.62, 0.0, 1.0)) * sqrt(clamp((vPlace.y + 0.68) / 0.1, 0.0, 1.0));
      if (vPoint.y > 0.0 && vPlace.y > -0.68) {
        ring = max(ring, 0.8 * lineAt(tongue, 0.0045, pixel));
        albedo = mix(albedo, GOLD * 1.05, 0.55 * (1.0 - smoothstep(-0.004, 0.0, tongue)));
      }
      albedo *= 1.0 - 0.86 * ring;
      // Rows of slots between the domes at the back, some with light in them.
      float back = smoothstep(-1.12, -1.32, vPlace.y) * (1.0 - smoothstep(-2.06, -2.08, vPlace.y));
      vec2 slotCell = vec2(place.x / 0.0085, vPlace.y / 0.034);
      vec2 slotAt = floor(slotCell);
      vec2 slotIn = abs(fract(slotCell) - 0.5);
      float group = hashOf(vec2(floor(slotAt.x / 5.0), slotAt.y), 14.0);
      float slot = (1.0 - smoothstep(0.17, 0.26, slotIn.x)) * (1.0 - smoothstep(0.24, 0.3, slotIn.y)) * step(0.5, group) * back;
      float upper = 1.0 - smoothstep(0.27, 0.28, abs(vPlace.x - floor(vPlace.x + 0.5)));
      slot *= upper * (1.0 - 0.7 * smoothstep(0.003, 0.008, pixel));
      albedo *= 1.0 - 0.9 * slot;
      glow += vec3(1.0, 0.55, 0.2) * slot * step(0.95, hashOf(slotAt, 21.0)) * 0.5;
      // The dark works below the plates, and the paler keel under them.
      float low = abs(vPlace.x - 0.5);
      float edge = 0.212 + 0.014 * step(0.5, hashOf(vec2(floor(vPlace.y / 0.09), 2.0), 31.0));
      float under = (1.0 - smoothstep(edge - 0.002, edge + 0.002, low)) * smoothstep(-0.02, -0.03, vPlace.y);
      float keel = 1.0 - smoothstep(0.09, 0.094, low);
      vec2 bay = vec2(low / 0.034, vPlace.y / 0.13);
      vec2 bayIn = abs(fract(bay) - 0.5);
      float hollow = (1.0 - smoothstep(0.34, 0.4, bayIn.x)) * (1.0 - smoothstep(0.4, 0.44, bayIn.y)) * step(0.35, hashOf(floor(bay), 9.0)) * (1.0 - keel);
      vec3 dark = mix(vec3(0.085, 0.066, 0.046), vec3(0.15, 0.135, 0.115), keel) * (0.7 + 0.5 * worn);
      dark *= (1.0 - 0.8 * hollow) * (1.0 - 0.6 * joints);
      albedo = mix(albedo, dark, under);
      vec2 lampCell = vec2(low / 0.0035, vPlace.y / 0.0055);
      float lamp = step(0.93, hashOf(floor(lampCell), 17.0)) * step(0.35, hashOf(floor(bay), 23.0)) * hollow * under;
      glow += vec3(1.0, 0.5, 0.16) * lamp * 0.4 * (1.0 - smoothstep(0.005, 0.011, pixel));
      // Behind the stern everything is dark.
      albedo *= mix(0.16, 1.0, smoothstep(-2.168, -2.15, vPlace.y));
    } else if (kind == ${MAKES.dome}) {
      // Every dome is open at the front, and rows of slots run round it.
      albedo = mix(albedo, GOLD * 1.08, 0.45);
      float turn = abs(vPlace.x - floor(vPlace.x + 0.5));
      float gate = 1.0 - smoothstep(0.85, 1.0, length(vec2((vPlace.y - 0.76) / 0.12, (turn - 0.16) / 0.042)));
      float rowOfSlots = (1.0 - smoothstep(0.2, 0.3, abs(fract(vPlace.y * 21.0) - 0.5))) * (1.0 - smoothstep(0.004, 0.007, abs(turn - 0.17))) * step(abs(vPlace.y), 0.6);
      albedo *= 1.0 - 0.9 * max(gate, rowOfSlots * (1.0 - smoothstep(0.008, 0.016, pixel)));
    }
    metal = 0.35;
  } else if (kind == ${MAKES.lip}) {
    float cut = fract(vPlace.x * 210.0);
    albedo = GOLD * (0.55 + 0.45 * valueNoise(vec3(vPlace.x * 70.0, vPlace.y * 2.0, 4.0)));
    albedo *= (0.8 + 0.3 * hashOf(vec2(floor(vPlace.x * 210.0), 1.0), 5.0)) * (1.0 - 0.4 * lineAt(min(cut, 1.0 - cut) * 0.012, 0.0008, pixel));
    // Its inner side is burnt dark all round. Along the lower jaw the underside is dark as well,
    // so that only a thin golden line is left there.
    float jaw = 1.0 - smoothstep(0.13, 0.19, abs(vPlace.x - 0.5));
    albedo *= mix(1.0, 0.14, smoothstep(0.36, 0.52, vPlace.y) * (1.0 - jaw));
    albedo *= mix(1.0, 0.16, jaw * max(1.0 - smoothstep(0.28, 0.42, vPlace.y), smoothstep(0.7, 0.82, vPlace.y)));
    gloss = 0.5;
  } else if (kind == ${MAKES.gullet}) {
    float round = valueNoise(vec3(vPlace.x * 52.0, vPlace.y * 14.0, 2.0));
    float joints = 0.0;
    mottle(vec2(vPlace.x * 2.1, vPlace.y), pixel, joints);
    albedo = vec3(0.066, 0.042, 0.024) * (0.3 + round * 1.2) * (1.0 - 0.7 * joints);
    // Black machines in round clusters all over the walls: one large, a ring of nine, a ring of fifteen.
    vec2 clusterAt = vec2(vPlace.x * 14.0, vPlace.y * 3.6);
    vec2 clusterCell = floor(clusterAt);
    vec3 clusterChance = hash33(vec3(clusterCell, 4.0));
    vec2 fromCluster = fract(clusterAt) - 0.5 - 0.16 * (clusterChance.xy - 0.5);
    float clusterReach = length(fromCluster) / (0.32 + 0.12 * clusterChance.z);
    float clusterTurn = atan(fromCluster.y, fromCluster.x) * 0.15915494;
    float machines = 1.0 - smoothstep(0.3, 0.34, clusterReach);
    machines = max(machines, 1.0 - smoothstep(0.32, 0.4, length(vec2(fract(clusterTurn * 9.0) - 0.5, (clusterReach - 0.56) * 3.6))));
    machines = max(machines, 1.0 - smoothstep(0.3, 0.38, length(vec2(fract(clusterTurn * 15.0) - 0.5, (clusterReach - 0.86) * 4.6))));
    machines *= step(0.2, clusterChance.x) * smoothstep(0.1, 0.16, vPlace.y) * (1.0 - smoothstep(0.86, 0.95, vPlace.y));
    albedo *= 1.0 - 0.9 * machines;
    // The inner face of the lower lip still shows some of its gold.
    float shelf = (1.0 - smoothstep(0.035, 0.05, vPlace.y)) * (1.0 - smoothstep(0.13, 0.17, abs(vPlace.x - 0.5)));
    albedo = mix(albedo, GOLD * 0.3, shelf);
    metal = 0.2;
  } else if (kind == ${MAKES.machine}) {
    albedo = vec3(0.022, 0.015, 0.011) * (0.5 + 0.9 * tone);
  } else if (kind == ${MAKES.gold} || kind == ${MAKES.terrace}) {
    albedo = mix(vec3(0.2, 0.11, 0.032), vec3(0.8, 0.54, 0.2), tone * tone);
    gloss = 0.6;
    metal = 0.8;
    // Lit windows up the towers; from afar they are a warm shimmer.
    vec2 pane = floor(vec2(vPoint.x + vPoint.z, vPoint.y) / vec2(0.0022, 0.0034));
    float window = step(0.72, hashOf(pane, tone * 40.0)) * abs(1.0 - abs(normal.y));
    window = mix(window, 0.34 * (1.0 - abs(normal.y)), smoothstep(0.0005, 0.0013, pixel));
    glow += vec3(1.0, 0.66, 0.27) * window * (0.8 + 2.4 * tone * tone * tone) * smoothstep(-0.1, 0.8, vPlace.y);
    open = 0.45 + 0.55 * smoothstep(0.0, 0.5, vPlace.y);
    if (kind == ${MAKES.terrace}) {
      albedo *= 0.8;
      open = 1.0;
      glow *= 0.3;
    }
  } else if (kind == ${MAKES.tooth}) {
    albedo = vec3(0.62, 0.47, 0.27) * (0.8 + 0.4 * tone);
  } else if (kind == ${MAKES.works}) {
    albedo = vec3(0.12, 0.092, 0.064) * (0.55 + tone);
  } else if (kind == ${MAKES.rock}) {
    vec3 ball = normalize(turnPrey(vPoint - PREY, time * -0.012));
    float block = 0.0;
    float gap = 0.0;
    float height = brokenGround(ball, block, gap);
    // Its slope, from two looks a little to the side.
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), ball));
    vec3 north = cross(ball, east);
    float ignoredBlock = 0.0;
    float ignoredGap = 0.0;
    float reach = max(0.016, pixel * 6.0);
    float eastward = brokenGround(normalize(ball + east * reach), ignoredBlock, ignoredGap) - height;
    float northward = brokenGround(normalize(ball + north * reach), ignoredBlock, ignoredGap) - height;
    normal = normalize(normal - turnPrey(east * eastward + north * northward, time * 0.012) * 0.085 / reach);
    albedo = mix(vec3(0.075, 0.045, 0.034), vec3(0.34, 0.28, 0.25), block * block);
    albedo = mix(albedo, vec3(0.42, 0.18, 0.08), step(0.84, block) * 0.7);
    albedo *= 0.65 + 0.7 * valueNoise(ball * 44.0);
    albedo *= 1.0 - 0.88 * gap;
    open = 1.0 - 0.8 * gap;
    metal = 0.1;
    gloss = 0.2;
  } else if (kind == ${MAKES.engine}) {
    albedo = vec3(0.13, 0.105, 0.08);
    glow += vec3(1.0, 0.42, 0.12) * smoothstep(0.8, 0.97, vPlace.y) * 1.1;
  }

  // The Sun. Domes and the palace shade the hull round them.
  float toSun = dot(normal, sun);
  // Dust scatters the light a little way past the edge of the shade.
  float lit = pow(max((toSun + 0.14) / 1.14, 0.0), 1.25);
  if (!isInside) {
    float ownDome = 0.9;
    if (kind == ${MAKES.dome}) {
      ownDome = 1.02;
    }
    for (int index = 0; index < DOMES; index++) {
      vec3 from = (vPoint - domeCentres[index]) / domeSizes[index];
      float reach = dot(from, from);
      #ifdef HAS_SHADOWS
      if (reach > ownDome && reach < 40.0) {
        vec3 toward = sun / domeSizes[index];
        float along = -dot(from, toward) / dot(toward, toward);
        if (along > 0.0) {
          lit *= smoothstep(0.9, 1.03, length(from + toward * along));
        }
      }
      #endif
      if (reach > ownDome) {
        open *= mix(0.45, 1.0, smoothstep(1.0, 1.7, reach));
      }
    }
  } else {
    // Sunlight reaches into the mouth only where the lips leave the way free.
    vec3 door = vPoint + sun * max(wayOut(vPoint, sun), 0.0);
    float height = clamp((door.y + 0.18) / 0.45, 0.0, 1.0);
    float halfWidth = 0.41 * (1.0 - height * height);
    lit *= smoothstep(0.03, -0.03, abs(door.x) - halfWidth) * smoothstep(-0.26, -0.22, door.y) * smoothstep(0.02, 0.1, sun.z) * 0.1;
  }

  // Clouds of dust throw broad soft shadows on the hull, deepest low on its flanks.
  if (kind == ${MAKES.rock}) {
    // Its lower half hangs in the shade of the dust and the jaw.
    lit *= smoothstep(-0.55, 0.75, normal.y + 0.25 * normal.x);
  } else if (!isInside) {
    float shadeCloud = valueNoise(vec3(vPoint.x * 2.1 - vPoint.z * 0.9, vPoint.y * 2.0, vPoint.z * 2.3) + 2.6);
    lit *= mix(0.2, 1.15, smoothstep(0.25, 0.7, shadeCloud + 1.5 * vPoint.y - 0.02));
  }

  vec3 warmSun = vec3(1.0, 0.89, 0.67) * 2.05;
  vec3 halfway = normalize(sun + toEye);
  float shine = pow(max(dot(normal, halfway), 0.0), mix(10.0, 60.0, gloss)) * mix(0.25, 1.2, gloss) * metal;
  vec3 color = albedo * (1.0 + shine * 2.0) * lit * mix(open, 1.0, 0.6) * warmSun;

  // Light thrown back by the dust round the ship: brown from below, cold from above.
  float skyward = dot(normal, normalize(sun * 0.6 + vec3(0.0, 0.5, 0.2))) * 0.5 + 0.5;
  color += albedo * mix(vec3(0.06, 0.04, 0.027), vec3(0.07, 0.07, 0.075), skyward) * open;
  float grazing = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 3.0);

  if (isInside) {
    // The fire in the throat lights the walls, and the smoke in front of them glows.
    vec3 toThroat = THROAT - vPoint;
    float reach = length(toThroat);
    float facing = max(dot(normal, toThroat / max(reach, 0.001)) * 0.8 + 0.2, 0.0);
    color += albedo * EMBER * facing * 1.35 * (1.0 - 0.6 * step(${MAKES.tooth - 0.5}, float(kind))) / (0.04 + reach * reach * 14.0);
    if (kind == ${MAKES.throat}) {
      float swirl = fbm(vec3(vPoint.xy * 13.0, time * 0.02));
      float core = 1.0 - smoothstep(0.0, 0.2, length(vPoint.xy * vec2(0.7, 1.0) - vec2(0.0, -0.02)));
      color = mix(vec3(0.42, 0.036, 0.004), vec3(0.95, 0.19, 0.026), core * 0.8 + swirl * 1.0 - 0.5) * (0.5 + 1.0 * swirl);
      // The fire has no edge: it dies away into the dark red of the walls round it.
      color *= mix(0.16, 1.0, smoothstep(0.0, 0.62, vPlace.y + 0.5 * (swirl - 0.5)));
    }
    float through = max(wayOut(vPoint, toEye), 0.0);
    vec3 halfPoint = vPoint + toEye * through * 0.4;
    float near = 1.0 / (1.0 + 22.0 * dot(halfPoint - THROAT, halfPoint - THROAT));
    float cloud = 0.6 + 0.8 * fbm(halfPoint * 5.0 + vec3(0.0, 0.0, time * 0.012));
    float smoke = 1.0 - exp(-through * 1.6 * cloud);
    color = mix(color, vec3(0.55, 0.052, 0.007) * near * 0.85 + vec3(0.014, 0.008, 0.005), smoke * 0.5);
  } else {
    color += vec3(0.16, 0.11, 0.055) * grazing * (0.25 + 0.75 * smoothstep(-0.4, 0.5, toSun)) * open * 0.6;
    // The glow of the mouth on the ground of the lip.
    if (kind == ${MAKES.lip}) {
      color += albedo * EMBER * 0.12 * smoothstep(0.4, 1.0, vPlace.y);
    }
  }
  color += glow;

  // Dust between the ship and the eye.
  float far = max(-vPoint.z, 0.0);
  float drift = fbm(vec3(vPoint.x * 2.6 + vPoint.z * 0.6, vPoint.y * 4.5, vPoint.z * 1.3) + 4.0);
  float low = smoothstep(0.12, -0.3, vPoint.y);
  float veil = 0.05 + 0.16 * far + 0.72 * smoothstep(0.6, 2.2, far) + low * smoothstep(0.0, 1.0, far) * 0.55;
  veil *= 0.72 + 0.95 * smoothstep(0.3, 0.7, drift);
  color = mix(color, vec3(0.078, 0.054, 0.029), clamp(veil, 0.0, 0.9));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// The ship's one material. `domes` are the domes that shade the hull (see
// buildShipShape).
function createShipMaterial(context, domes) {
  const THREE = context.THREE;
  const defines = { OCTAVES: Math.min(context.quality.octaves, 4), DOMES: domes.length };
  if (context.quality.shadowSteps > 0) {
    defines.HAS_SHADOWS = 1;
  }
  const uniforms = {
    sunDirection: context.shared.sunDirection,
    time: context.shared.time,
    domeCentres: {
      value: domes.map((dome) => {
        return dome.centre;
      }),
    },
    domeSizes: {
      value: domes.map((dome) => {
        return dome.size;
      }),
    },
  };
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: NEARNESS_GLSL + PREY_GLSL + SHIP_VERTEX_GLSL, fragmentShader: NOISE_GLSL + PREY_GLSL + SHIP_FRAGMENT_GLSL });
}

/* The dust. */

// Clouds of brown dust round the ship, as soft discs that always face the camera. The
// ones behind it let its dark side stand out; those before its flank and its stern hide a
// part of it. [place in the ship's own space, size, how thick it is].
const CLOUDS = [
  [[0.5, -0.1, -3.2], 2.6, 0.75],
  [[-1.3, 0.2, -2.6], 2.1, 0.45],
  [[1.0, -0.75, -1.3], 1.25, 0.8],
  [[0.75, -0.1, -2.3], 0.85, 0.6],
  [[-0.4, -0.8, -0.3], 1.1, 0.35],
];

// The stars of the paintings: a yellow one that blazes above the palace, where the ship's light
// comes from, and cold blue ones to the left. They share the dust's draw call. [to the
// right, up, ahead] as in PLACEMENT, size, and how blue it is (0 to 1).
const STARS = [
  [[-0.53, 2.64, 14], 2.0, 0],
  [[-2.99, 2.95, 14], 0.44, 1],
  [[-3.73, 1.4, 14], 0.4, 1],
  [[-4.53, 3.4, 14], 0.36, 1],
  [[-5.62, 0.92, 14], 0.5, 1],
  [[-6.93, -1.05, 14], 0.46, 1],
  [[-6.4, -4.03, 14], 0.58, 1],
  [[-7.89, -5.26, 14], 0.42, 1],
  [[-5.57, -6.78, 14], 0.52, 1],
  [[-6.33, 2.48, 14], 0.38, 1],
];

const DUST_VERTEX_GLSL = `
attribute vec3 middle;
attribute vec3 cloud;
uniform vec3 mouth;
varying vec2 vCorner;
varying vec2 vCloud;
varying float vIsStar;
void main() {
  float shown = nearness((modelMatrix * vec4(mouth, 1.0)).xyz);
  vCorner = position.xy;
  vIsStar = step(1.0, cloud.z);
  if (vIsStar > 0.5) {
    // The stars belong to the view from the stop itself, not to that from Titan or Nessus.
    shown = 1.0 - smoothstep(20.0, 50.0, distance(cameraPosition, modelMatrix[3].xyz));
  }
  vCloud = vec2(cloud.y * shown, cloud.z);
  vec4 placed = modelViewMatrix * vec4(middle, 1.0);
  placed.xy += position.xy * cloud.x * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * placed;
  if (shown <= 0.0) {
    gl_Position = gone();
  }
}
`;

// Each cloud is a warped cloud of noise that thins out toward its edge. The side toward the
// light, up and to the left, is paler.
const DUST_FRAGMENT_GLSL = `
uniform float time;
varying vec2 vCorner;
varying vec2 vCloud;
varying float vIsStar;
float dustAt(vec2 place) {
  vec3 point = vec3(place * vec2(2.3, 3.0), vCloud.y * 13.0 + time * 0.004);
  return fbm(point + 0.7 * valueNoise(point * 1.7 + 7.0));
}
void main() {
  float reach = length(vCorner);
  if (reach > 1.0) {
    discard;
  }
  if (vIsStar > 0.5) {
    // A white heart in a wide halo; the blue ones have four thin rays.
    float blue = vCloud.y - 1.0;
    float halo = (1.0 - reach) * (1.0 - reach);
    float rays = exp(-min(abs(vCorner.x), abs(vCorner.y)) * 40.0) * halo;
    vec3 tint = mix(vec3(1.0, 0.66, 0.16), vec3(0.12, 0.36, 1.0), blue);
    vec3 glow = tint * (halo * halo * mix(0.75, 0.5, blue) + rays * 0.5 * blue);
    glow += mix(vec3(1.0, 0.9, 0.5), vec3(0.7, 0.88, 1.0), blue) * 2.6 * exp(-reach * reach * mix(190.0, 130.0, blue));
    gl_FragColor = vec4(glow * vCloud.x, 0.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  float dust = dustAt(vCorner);
  float beside = dustAt(vCorner + vec2(-0.09, 0.11));
  float edge = 1.0 - reach * reach;
  float cover = smoothstep(0.42, 0.8, dust + 0.22 * edge) * edge * edge * vCloud.x;
  float light = clamp(0.45 + (dust - beside) * 4.0, 0.08, 1.2);
  vec3 color = mix(vec3(0.022, 0.017, 0.013), vec3(0.1, 0.066, 0.034), light);
  gl_FragColor = vec4(color * cover, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Builds all clouds and stars as one mesh. `ship` is the placed ship.
function createDust(context, ship) {
  const THREE = context.THREE;
  const corners = [];
  const middles = [];
  const clouds = [];
  const indices = [];

  // Adds one disc: its middle, its size, its thickness and its number in the shader (from 1 on for
  // a star).
  function addDisc(middle, size, cover, number) {
    const first = middles.length / 3;
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corners.push(corner[0], corner[1], 0);
      middles.push(middle.x, middle.y, middle.z);
      clouds.push(size, cover, number);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  for (const star of STARS) {
    addDisc(placeInView(THREE, star[0]), star[1], 1, 1 + star[2]);
  }
  CLOUDS.forEach((cloud, index) => {
    addDisc(new THREE.Vector3().fromArray(cloud[0]).applyMatrix4(ship.matrix), cloud[1] * PLACEMENT.size, cloud[2], index / CLOUDS.length);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(corners), 3));
  geometry.setAttribute("middle", new THREE.BufferAttribute(new Float32Array(middles), 3));
  geometry.setAttribute("cloud", new THREE.BufferAttribute(new Float32Array(clouds), 3));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    uniforms: { time: context.shared.time, mouth: { value: ship.position } },
    defines: { OCTAVES: Math.min(context.quality.octaves, 4) },
    vertexShader: NEARNESS_GLSL + DUST_VERTEX_GLSL,
    fragmentShader: NOISE_GLSL + DUST_FRAGMENT_GLSL,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "leviathan-dust";
  mesh.frustumCulled = false;
  return mesh;
}

/* The stop. */

// The stop as a whole does not turn: only its rocks do.
const LEVIATHAN_LOOK = {
  sun: [0, 0, 1],
  light: {},
  faceLongitude: 0,
  roll: 0,
  inclination: 0,
  spin: 0,
};

// Where the ship lies, in the stop's own units (one is 30 of the flight's; the
// player's ship rests at the middle). `ahead` and `right` are the way the camera looks at
// the stop and its right hand (the "giant" framing in destinillion-journey.js).
//   mouth     the middle of the mouth: [to the right, up, ahead]
//   size      the length of one unit of the ship's own space
//   turn      how far the bow points to the left of the camera, in degrees
//   dip       how far the bow points down, so that its back can be seen
//   lean      how far it leans over to its right
//   tip       how far the whole picture of it is turned clockwise, in degrees
const VIEW = { ahead: [0.5, 0, -0.866], right: [0.866, 0, 0.5] };
const PLACEMENT = { mouth: [-0.46, -0.48, 3.0], size: 2.2, turn: 31, dip: 15.5, lean: 3, tip: 11 };

// The middle of the mouth in the ship's own space.
const MOUTH_MIDDLE = [0, 0, -0.11];

// The dark icy rocks the ship feeds on, in measured shapes: Vesta's, round and
// cratered, and Eros's, long.
const ROCK_KINDS = {
  round: { shapes: ["vesta"], colour: 0x77604a, secondColour: 0x594b3f, sunStrength: 1.45 },
  long: { shapes: ["eros"], colour: 0x7a694f, secondColour: 0x625b50, sunStrength: 1.45 },
};

// How many rocks drift about at each quality, and how finely they are cut (12 x the
// number squared triangles).
const ROCK_LEVELS = {
  ultra: { rocks: 110, cuts: 6 },
  high: { rocks: 80, cuts: 5 },
  medium: { rocks: 50, cuts: 4 },
  low: { rocks: 28, cuts: 3 },
};

// The rocks go the same way as the ship (see NEARNESS_GLSL), by the camera's distance to its
// throat.
const ROCK_FADE_REACH = [185, 265];

// A place seen from the resting ship: `right`, `up` and `ahead` of it.
function placeInView(THREE, place) {
  return new THREE.Vector3(0, place[1], 0)
    .addScaledVector(new THREE.Vector3().fromArray(VIEW.right), place[0])
    .addScaledVector(new THREE.Vector3().fromArray(VIEW.ahead), place[2]);
}

// Turns and places `object` as PLACEMENT says.
function placeShip(THREE, object) {
  const turn = THREE.MathUtils.degToRad(PLACEMENT.turn);
  const dip = THREE.MathUtils.degToRad(PLACEMENT.dip);
  const level = placeInView(THREE, [-Math.sin(turn), 0, -Math.cos(turn)]);
  const nose = level.clone().multiplyScalar(Math.cos(dip));
  nose.y -= Math.sin(dip);
  const port = new THREE.Vector3(0, 1, 0).cross(nose).normalize();
  const top = new THREE.Vector3().crossVectors(nose, port);
  const lean = new THREE.Quaternion().setFromAxisAngle(nose, THREE.MathUtils.degToRad(PLACEMENT.lean));
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(port, top, nose)).premultiply(lean);
  const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().fromArray(VIEW.ahead), THREE.MathUtils.degToRad(PLACEMENT.tip));
  object.quaternion.premultiply(tip);
  object.scale.setScalar(PLACEMENT.size);
  const middle = new THREE.Vector3().fromArray(MOUTH_MIDDLE).multiplyScalar(PLACEMENT.size).applyQuaternion(object.quaternion);
  object.position.copy(placeInView(THREE, PLACEMENT.mouth)).sub(middle);
  object.updateMatrix();
}

// The rocks: the broken pieces of the world in the mouth, trailing into the throat, and a
// loose stream of small ones that narrows toward it. `ship` is the placed ship, and
// everything is measured from `throat`, a point deep in its mouth.
async function buildRocks(context, ship, throat) {
  const THREE = context.THREE;
  const detail = ROCK_LEVELS[context.quality.quality];

  // A point of the ship's own space as the rocks see it.
  function fromShip(point) {
    return new THREE.Vector3().fromArray(point).applyMatrix4(ship.matrix).sub(throat);
  }

  // The broken world in the mouth, which is part of the ship's mesh, keeps its place clear.
  const prey = { position: fromShip(PREY.middle), size: PREY.radius * PLACEMENT.size };
  const rocks = scatterRocks(THREE, {
    seed: 41,
    count: detail.rocks,
    kinds: ["round", "long"],
    placed: [prey],
    smallest: 0.0035,
    largest: 0.045,
    place(random) {
      const angle = random() * Math.PI * 2;
      const spread = Math.sqrt(random());
      const share = random();
      // Two in five are pieces of the broken world, on their way down the throat.
      if (random() < 0.4) {
        const path = [-0.06 + 0.06 * share + Math.cos(angle) * spread * 0.13, 0.05 - 0.05 * share + Math.sin(angle) * spread * 0.12, 0.2 - 0.6 * share];
        return fromShip(path).toArray();
      }
      const away = 0.15 + 1.35 * share;
      const width = 0.16 + 0.55 * away;
      return fromShip([-0.12 * away + Math.cos(angle) * spread * width, 0.05 + Math.sin(angle) * spread * width * 0.75, away]).toArray();
    },
    cutsFor() {
      return detail.cuts;
    },
  });
  // Nothing near the throat is larger than a speck.
  const loose = rocks.slice(1);
  for (const rock of loose) {
    rock.size = Math.min(rock.size, 0.004 + 0.02 * rock.position.length());
  }
  return createShapedRocks(context, { kinds: ROCK_KINDS, rocks: loose, fadeReach: ROCK_FADE_REACH });
}

// Builds the Leviathan stop.
async function buildLeviathan(context) {
  const THREE = context.THREE;
  const shape = buildShipShape(THREE, context.quality.quality);
  const ship = new THREE.Mesh(shape.geometry, createShipMaterial(context, shape.domes));
  ship.name = "leviathan";
  placeShip(THREE, ship);
  context.tilt.add(ship, createDust(context, ship));

  // Its throat draws the rocks in: they close up toward it, ever more slowly.
  const throat = new THREE.Vector3(0, 0, -GULLET_DEPTH).applyMatrix4(ship.matrix);
  const rocks = await buildRocks(context, ship, throat);
  rocks.position.copy(throat);
  context.tilt.add(rocks);
  context.updaters.push((elapsedSeconds) => {
    rocks.scale.setScalar(1 - 0.16 * (elapsedSeconds / (elapsedSeconds + 300)));
  });
  context.radius = 1;
  context.extent = 1;
}

// The shape maps of the rocks, which other stops use too.
function leviathanFiles(level) {
  return [shapeFile("vesta", level), shapeFile("eros", level)];
}

// The stop for the list of worlds in destinillion-bodies.js.
export const LEVIATHAN_WORLD = { look: LEVIATHAN_LOOK, maps: leviathanFiles, build: buildLeviathan };
