// Explore: the painted pictures of the Forgotten Shore (see
// forgotten-shore-around.js): blown sand, layered sandstone, the plates of old
// ships and cast concrete. All of them tile. Also the cards for leaves and grass.

import { seededRandom } from "../../fishing/fish-models.js";
import { drawWrapped, paintSurface } from "./around-kit.js";

const FULL_TURN = Math.PI * 2;

// A soft round stain at a place, wrapped round the edges of the picture.
function stain(pen, size, pointX, pointY, reach, ink, strength) {
  drawWrapped(pen, size, function wash() {
    const blend = pen.createRadialGradient(pointX, pointY, 0, pointX, pointY, reach);
    blend.addColorStop(0, "rgba(" + ink + "," + strength + ")");
    blend.addColorStop(0.55, "rgba(" + ink + "," + strength * 0.5 + ")");
    blend.addColorStop(1, "rgba(" + ink + ",0)");
    pen.fillStyle = blend;
    pen.fillRect(pointX - reach, pointY - reach, reach * 2, reach * 2);
  });
}

// A crooked line that wanders on from a place. `look`: { steps, stride, bend,
// heading (or it goes anywhere), layers: [{ ink, width, lower }] }.
function wander(pen, size, random, look) {
  let pointX = random() * size;
  let pointY = random() * size;
  let heading = random() * FULL_TURN;
  if (look.heading !== undefined) {
    heading = look.heading + (random() - 0.5) * 0.5;
  }
  const places = [[pointX, pointY]];
  for (let step = 0; step < look.steps; step += 1) {
    heading += (random() - 0.5) * look.bend;
    pointX += Math.cos(heading) * look.stride;
    pointY += Math.sin(heading) * look.stride;
    places.push([pointX, pointY]);
  }
  drawWrapped(pen, size, function trace() {
    for (const layer of look.layers) {
      pen.strokeStyle = layer.ink;
      pen.lineWidth = layer.width;
      pen.beginPath();
      for (const place of places) {
        pen.lineTo(place[0], place[1] + layer.lower);
      }
      pen.stroke();
    }
  });
}

// A dirty run that starts sharp at `top` and fades out below it.
function run(pen, size, left, top, wide, long, ink, strength) {
  drawWrapped(pen, size, function drip() {
    const fade = pen.createLinearGradient(0, top, 0, top + long);
    fade.addColorStop(0, "rgba(" + ink + "," + strength + ")");
    fade.addColorStop(1, "rgba(" + ink + ",0)");
    pen.fillStyle = fade;
    pen.fillRect(left, top, wide, long);
  });
}

// Blown sand: low ripples, footmarks, grit, a few stones and dead stalks.
function paintSand(pen, size) {
  const random = seededRandom(3307);
  const scale = size / 1024;
  pen.fillStyle = "#9c7a58";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 190; index += 1) {
    let ink = "192,156,116";
    if (random() < 0.5) {
      ink = "92,66,46";
    }
    stain(pen, size, random() * size, random() * size, size * (0.02 + random() * 0.1), ink, 0.08 + random() * 0.16);
  }
  // Ripples the wind left, short and broken.
  for (let index = 0; index < 330; index += 1) {
    wander(pen, size, random, {
      steps: 6 + Math.floor(random() * 14), stride: 9 * scale, bend: 0.36, heading: 0.35,
      layers: [{ ink: "rgba(214,178,134," + (0.12 + random() * 0.2) + ")", width: (2 + random() * 3) * scale, lower: -2.6 * scale }, { ink: "rgba(70,46,30," + (0.12 + random() * 0.24) + ")", width: (1.6 + random() * 2.6) * scale, lower: 1.4 * scale }],
    });
  }
  // Trodden places.
  for (let index = 0; index < 120; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (7 + random() * 12) * scale;
    const turn = random() * FULL_TURN;
    drawWrapped(pen, size, function tread() {
      pen.fillStyle = "rgba(66,44,30,0.26)";
      pen.beginPath();
      pen.ellipse(pointX, pointY, reach, reach * 0.55, turn, 0, FULL_TURN);
      pen.fill();
      pen.strokeStyle = "rgba(216,180,138,0.3)";
      pen.lineWidth = 2 * scale;
      pen.beginPath();
      pen.ellipse(pointX, pointY + 2 * scale, reach * 1.05, reach * 0.6, turn, 0.3, 2.6);
      pen.stroke();
    });
  }
  for (let index = 0; index < 2300; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (0.7 + random() * random() * random() * random() * 13) * scale;
    const turn = random() * FULL_TURN;
    const light = 92 + random() * 84;
    drawWrapped(pen, size, function stone() {
      pen.fillStyle = "rgba(44,30,20,0.5)";
      pen.beginPath();
      pen.ellipse(pointX + reach * 0.3, pointY + reach * 0.44, reach * 1.1, reach * 0.8, turn, 0, FULL_TURN);
      pen.fill();
      pen.fillStyle = "rgb(" + Math.round(light * 1.1) + "," + Math.round(light * 0.86) + "," + Math.round(light * 0.66) + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, reach, reach * 0.7, turn, 0, FULL_TURN);
      pen.fill();
    });
  }
  const litter = ["#6d5a30", "#8d7a44", "#4f4426", "#3c3220"];
  for (let index = 0; index < 620; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const way = random() * FULL_TURN;
    const long = (4 + random() * 13) * scale;
    pen.strokeStyle = litter[Math.floor(random() * litter.length)];
    pen.lineWidth = (0.8 + random()) * scale;
    pen.beginPath();
    pen.moveTo(pointX, pointY);
    pen.lineTo(pointX + Math.cos(way) * long, pointY + Math.sin(way) * long);
    pen.stroke();
  }
}

// Sandstone in thin, uneven, broken beds.
function paintRock(pen, size) {
  const random = seededRandom(2519);
  const scale = size / 1024;
  pen.fillStyle = "#94755a";
  pen.fillRect(0, 0, size, size);
  let row = 0;
  while (row < size) {
    let thick = size * (0.016 + random() * 0.046);
    if (random() < 0.5) {
      thick = size * (0.005 + random() * 0.011);
    }
    const light = 0.8 + random() * 0.28;
    const red = 1 + (random() - 0.4) * 0.16;
    const waves = [random() * FULL_TURN, random() * FULL_TURN, random() * FULL_TURN];
    const lift = (2 + random() * 5) * scale;
    const top = row;
    const bandHeight = thick;
    const shadow = 0.06 + random() * random() * 0.5;
    const steps = [];
    let depth = 0;
    for (let step = 0; step < 65; step += 1) {
      if (random() < 0.3) {
        depth = (random() - 0.35) * Math.min(thick * 0.55, 15 * scale);
      }
      steps.push(depth + (random() - 0.5) * 2.4 * scale);
    }
    steps[64] = steps[0];
    drawWrapped(pen, size, function bed() {
      function edge(across) {
        const turn = (across / size) * FULL_TURN;
        return (Math.sin(turn + waves[0]) + 0.6 * Math.sin(turn * 3 + waves[1]) + 0.35 * Math.sin(turn * 7 + waves[2])) * lift + steps[Math.round(across / size * 64)];
      }
      pen.fillStyle = "rgb(" + Math.round(150 * light * red) + "," + Math.round(119 * light) + "," + Math.round(90 * light) + ")";
      pen.beginPath();
      for (let across = 0; across <= size; across += size / 64) {
        pen.lineTo(across, top + edge(across));
      }
      pen.lineTo(size, top + bandHeight + 14 * scale);
      pen.lineTo(0, top + bandHeight + 14 * scale);
      pen.closePath();
      pen.fill();
      for (const layer of [["rgba(238,198,150,0.2)", 2 * scale, 2.2 * scale], ["rgba(38,22,12," + shadow + ")", (2 + random() * 5) * scale, -1.4 * scale]]) {
        pen.strokeStyle = layer[0];
        pen.lineWidth = layer[1];
        pen.beginPath();
        for (let across = 0; across <= size; across += size / 64) {
          pen.lineTo(across, top + edge(across) + layer[2]);
        }
        pen.stroke();
      }
    });
    row += thick;
  }
  for (let index = 0; index < 200; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const wide = size * (0.02 + random() * 0.13);
    let ink = "226,184,136,";
    if (random() < 0.62) {
      ink = "66,40,26,";
    }
    const strength = 0.08 + random() * 0.2;
    const high = size * (0.003 + random() * 0.018);
    drawWrapped(pen, size, function smear() {
      pen.fillStyle = "rgba(" + ink + strength + ")";
      pen.beginPath();
      pen.ellipse(pointX, pointY, wide, high, 0, 0, FULL_TURN);
      pen.fill();
    });
  }
  // The grain of the beds: thousands of short, thin, nearly level strokes.
  for (let index = 0; index < 5200; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    let ink = "40,26,18,";
    if (random() < 0.42) {
      ink = "228,196,156,";
    }
    pen.strokeStyle = "rgba(" + ink + (0.1 + random() * 0.26) + ")";
    pen.lineWidth = (0.7 + random() * 1.9) * scale;
    pen.beginPath();
    pen.moveTo(pointX, pointY);
    pen.quadraticCurveTo(pointX + 14 * scale, pointY + (random() - 0.5) * 7 * scale, pointX + (14 + random() * 60) * scale, pointY + (random() - 0.5) * 7 * scale);
    pen.stroke();
  }
  for (let index = 0; index < 1500; index += 1) {
    const reach = (0.7 + random() * 2.6) * scale;
    pen.fillStyle = "rgba(52,32,20," + (0.12 + random() * 0.3) + ")";
    pen.fillRect(random() * size, random() * size, reach * 1.8, reach);
  }
  // Short upright joints from bed to bed, with one side lit.
  for (let joint = 0; joint < 160; joint += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const long = size * (0.012 + random() * 0.045);
    const wide = (2 + random() * 7) * scale;
    const lean = (random() - 0.5) * 12 * scale;
    const ink = "rgba(30,18,11," + (0.14 + random() * 0.26) + ")";
    drawWrapped(pen, size, function split() {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.moveTo(pointX, pointY);
      pen.lineTo(pointX + wide, pointY);
      pen.lineTo(pointX + wide * 0.4 + lean, pointY + long);
      pen.closePath();
      pen.fill();
      pen.strokeStyle = "rgba(232,196,150,0.35)";
      pen.lineWidth = 1.6 * scale;
      pen.beginPath();
      pen.moveTo(pointX + wide + scale, pointY);
      pen.lineTo(pointX + wide * 0.4 + lean + scale, pointY + long);
      pen.stroke();
    });
  }
  for (let crack = 0; crack < 26; crack += 1) {
    wander(pen, size, random, {
      steps: 6 + Math.floor(random() * 16), stride: 10 * scale, bend: 0.9, heading: Math.PI / 2,
      layers: [{ ink: "rgba(232,192,146,0.32)", width: 2 * scale, lower: 2.4 * scale }, { ink: "rgba(34,18,11,0.5)", width: (1 + random() * 1.6) * scale, lower: 0 }],
    });
  }
}

// The rust under a ship's paint: scales, pits, welded joints of its plates and
// runs from every one of them.
function paintRust(pen, size) {
  const random = seededRandom(5171);
  const scale = size / 1024;
  pen.fillStyle = "#74493a";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 420; index += 1) {
    let ink = "44,26,22";
    const pick = random();
    if (pick < 0.3) {
      ink = "162,92,56";
    } else if (pick < 0.5) {
      ink = "124,82,70";
    }
    stain(pen, size, random() * size, random() * size, size * (0.006 + random() * random() * 0.09), ink, 0.16 + random() * 0.34);
  }
  // Scales that lift off in flakes.
  for (let index = 0; index < 900; index += 1) {
    const pointX = random() * size;
    const pointY = random() * size;
    const reach = (2 + random() * random() * 16) * scale;
    const corners = [];
    for (let corner = 0; corner < 7; corner += 1) {
      const out = reach * (0.5 + random() * 0.7);
      corners.push([Math.cos(corner / 7 * FULL_TURN) * out, Math.sin(corner / 7 * FULL_TURN) * out * 0.7]);
    }
    let ink = "rgba(50,28,22,0.34)";
    if (random() < 0.4) {
      ink = "rgba(176,108,70,0.28)";
    }
    drawWrapped(pen, size, function flake() {
      pen.fillStyle = ink;
      pen.beginPath();
      for (const corner of corners) {
        pen.lineTo(pointX + corner[0], pointY + corner[1]);
      }
      pen.fill();
    });
  }
  for (let index = 0; index < 360; index += 1) {
    let ink = "42,22,18";
    if (random() < 0.4) {
      ink = "168,86,48";
    }
    run(pen, size, random() * size, Math.floor(random() * 8) * size / 8, (1 + random() * 6) * scale, size * (0.03 + random() * random() * 0.24), ink, 0.2 + random() * 0.36);
  }
  // Joints of the plates, and their rivets.
  for (let line = 0; line < 8; line += 1) {
    const place = line * size / 8;
    pen.fillStyle = "rgba(26,14,12,0.6)";
    pen.fillRect(0, place, size, 2.2 * scale);
    pen.fillStyle = "rgba(206,150,118,0.3)";
    pen.fillRect(0, place + 2.4 * scale, size, 1.6 * scale);
    if (line % 2 === 0) {
      const shift = (line % 4) * size / 32;
      pen.fillStyle = "rgba(26,14,12,0.5)";
      pen.fillRect(place + shift, 0, 2 * scale, size);
    }
    for (let rivet = 0; rivet < 64; rivet += 1) {
      pen.fillStyle = "rgba(30,16,13,0.55)";
      pen.fillRect(rivet * size / 64, place + 8 * scale, 3 * scale, 3 * scale);
      pen.fillStyle = "rgba(190,138,108,0.35)";
      pen.fillRect(rivet * size / 64, place + 7 * scale, 3 * scale, 1.2 * scale);
    }
  }
  for (let index = 0; index < 1300; index += 1) {
    pen.fillStyle = "rgba(28,15,12," + (0.15 + random() * 0.4) + ")";
    pen.fillRect(random() * size, random() * size, (1 + random() * 3) * scale, (1 + random() * 3) * scale);
  }
}

// Old concrete, cast in upright boards, with dark runs, chips and cracks.
function paintConcrete(pen, size) {
  const random = seededRandom(1187);
  const scale = size / 1024;
  pen.fillStyle = "#a49a90";
  pen.fillRect(0, 0, size, size);
  for (let index = 0; index < 210; index += 1) {
    let ink = "202,194,184";
    if (random() < 0.6) {
      ink = "98,86,78";
    }
    stain(pen, size, random() * size, random() * size, size * (0.02 + random() * 0.12), ink, 0.07 + random() * 0.17);
  }
  for (let line = 0; line < 14; line += 1) {
    pen.fillStyle = "rgba(60,50,44," + (0.1 + random() * 0.34) + ")";
    pen.fillRect(line * size / 14 + random() * 8 * scale, 0, (1.4 + random() * 2.4) * scale, size);
  }
  for (let index = 0; index < 320; index += 1) {
    let ink = "56,46,42";
    if (random() < 0.22) {
      ink = "142,82,54";
    }
    run(pen, size, random() * size, random() * size, (1.5 + random() * 9) * scale, size * (0.05 + random() * random() * 0.4), ink, 0.1 + random() * 0.28);
  }
  for (let index = 0; index < 1300; index += 1) {
    pen.fillStyle = "rgba(54,45,40," + (0.1 + random() * 0.34) + ")";
    pen.fillRect(random() * size, random() * size, (1 + random() * 4) * scale, (1 + random() * 3) * scale);
  }
  for (let crack = 0; crack < 15; crack += 1) {
    wander(pen, size, random, {
      steps: 26, stride: 10 * scale, bend: 1.1,
      layers: [{ ink: "rgba(222,214,204,0.4)", width: 1.6 * scale, lower: 1.8 * scale }, { ink: "rgba(38,31,28,0.66)", width: 1.9 * scale, lower: 0 }],
    });
  }
}

// How many pixels a side the pictures have.
function pictureSizeFor(quality) {
  if (quality === "low") {
    return 400;
  }
  if (quality === "medium") {
    return 700;
  }
  return 1024;
}

// Paints the four pictures, with breaks between them. Returns [sand, rock, rust,
// concrete].
export async function paintSurfaces(THREE, quality, breathe) {
  const size = pictureSizeFor(quality);
  const list = [];
  for (const paint of [paintSand, paintRock, paintRust, paintConcrete]) {
    list.push(paintSurface(THREE, size, paint));
    await breathe();
  }
  return list;
}

// A picture for cards, with a clear ground: `paint(pen, size, random)` draws it.
function makeCardPicture(THREE, size, seed, paint) {
  const texture = paintSurface(THREE, size, function draw(pen) {
    paint(pen, size, seededRandom(seed));
  });
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// The one picture for everything that grows: upper left a spray of needles, upper
// right one of small leaves, lower left a clump of dry grass, lower right the
// yellow-green crown of a thin tree seen from far off.
export function makePlantPicture(THREE, quality) {
  let whole = 1024;
  if (quality === "low") {
    whole = 512;
  }
  return makeCardPicture(THREE, whole, 402, function paint(pen, size, random) {
    const half = size / 2;
    pen.lineCap = "round";
    // Twigs that spread out of the middle of a quarter, with what grows on them.
    function spray(left, colours, twigInk, twigs, addLeaf) {
      for (let twig = 0; twig < twigs; twig += 1) {
        let pointX = left + half * (0.5 + (random() - 0.5) * 0.3);
        let pointY = half * (0.5 + (random() - 0.5) * 0.3);
        let heading = random() * FULL_TURN;
        for (let step = 0; step < 8; step += 1) {
          const nextX = pointX + Math.cos(heading) * half * 0.055;
          const nextY = pointY + Math.sin(heading) * half * 0.055;
          if (Math.hypot(nextX - left - half / 2, nextY - half / 2) > half * 0.44) {
            break;
          }
          pen.strokeStyle = twigInk;
          pen.lineWidth = half * 0.009;
          pen.beginPath();
          pen.moveTo(pointX, pointY);
          pen.lineTo(nextX, nextY);
          pen.stroke();
          for (let leaf = 0; leaf < 13; leaf += 1) {
            const share = random();
            const ink = colours[Math.floor(random() * colours.length)];
            pen.strokeStyle = ink;
            pen.fillStyle = ink;
            addLeaf(pointX + (nextX - pointX) * share, pointY + (nextY - pointY) * share, heading, leaf);
          }
          pointX = nextX;
          pointY = nextY;
          heading += (random() - 0.5) * 1.1;
        }
      }
    }
    spray(0, ["#4a482e", "#5a5636", "#3b3b28", "#6c603e", "#313022"], "#46331f", 46, function needle(rootX, rootY, heading, leaf) {
      let side = 0.72;
      if (leaf % 2 === 0) {
        side = -0.72;
      }
      pen.lineWidth = half * 0.0105;
      pen.beginPath();
      pen.moveTo(rootX, rootY);
      pen.lineTo(rootX + Math.cos(heading + side) * half * 0.055, rootY + Math.sin(heading + side) * half * 0.055);
      pen.stroke();
    });
    spray(half, ["#6d673a", "#7d7244", "#565432", "#8a7a4c", "#48482c"], "#57503f", 42, function leaf(rootX, rootY) {
      pen.beginPath();
      pen.ellipse(rootX + (random() - 0.5) * half * 0.09, rootY + (random() - 0.5) * half * 0.09, half * 0.017, half * 0.011, random() * FULL_TURN, 0, FULL_TURN);
      pen.fill();
    });
    const straw = ["#7f7046", "#978454", "#655c3a", "#a69262", "#544f32", "#6c673c"];
    for (let blade = 0; blade < 130; blade += 1) {
      const root = half * (0.5 + (random() - 0.5) * 0.7);
      const lean = (root / half - 0.5) * 0.7 + (random() - 0.5) * 0.4;
      const high = half * (0.3 + random() * 0.62) * (1 - Math.abs(root / half - 0.5) * 0.7);
      pen.strokeStyle = straw[Math.floor(random() * straw.length)];
      pen.lineWidth = half * (0.007 + random() * 0.008);
      pen.beginPath();
      pen.moveTo(root, size - 1);
      pen.quadraticCurveTo(root + lean * half * 0.12, size - high * 0.6, root + lean * half * 0.42, size - high);
      pen.stroke();
    }
    const crown = ["#77754c", "#8a8458", "#646442", "#989062", "#525238"];
    const root = half * 1.5;
    pen.strokeStyle = "#6a6050";
    pen.lineWidth = half * 0.022;
    pen.beginPath();
    pen.moveTo(root, size - 1);
    pen.lineTo(root + half * 0.02, half * 1.16);
    pen.stroke();
    // Boughs that end in flat, loose pads of leaves with the sky between them.
    const pads = [[-0.2, 0.42, 0.13], [0.16, 0.5, 0.15], [-0.27, 0.62, 0.14], [0.27, 0.68, 0.14], [-0.06, 0.66, 0.13], [-0.16, 0.8, 0.16], [0.13, 0.84, 0.16], [0, 0.92, 0.12], [0.3, 0.52, 0.09], [-0.33, 0.5, 0.08]];
    for (const pad of pads) {
      const middleX = root + pad[0] * half;
      const middleY = size - pad[1] * half;
      pen.strokeStyle = "#5c5044";
      pen.lineWidth = half * 0.011;
      pen.beginPath();
      pen.moveTo(root + half * 0.01, middleY + half * 0.16);
      pen.quadraticCurveTo(root + pad[0] * half * 0.5, middleY + half * 0.05, middleX, middleY);
      pen.stroke();
      for (let leaf = 0; leaf < 120; leaf += 1) {
        const angle = random() * FULL_TURN;
        const out = Math.sqrt(random()) * pad[2] * half;
        // The upper leaves of a pad are lit, the lower ones dark.
        let shade = Math.floor(random() * crown.length);
        if (Math.sin(angle) > 0.4 && random() < 0.7) {
          shade = 4;
        }
        pen.fillStyle = crown[shade];
        pen.beginPath();
        pen.ellipse(middleX + Math.cos(angle) * out, middleY + Math.sin(angle) * out * 0.42, half * 0.018, half * 0.011, random() * 3, 0, FULL_TURN);
        pen.fill();
      }
    }
  });
}
