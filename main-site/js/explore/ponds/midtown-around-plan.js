// Explore: where everything stands in Midtown, as plain numbers.
//
// The places are read off the plan of the map in the game's guide, in that plan's
// own points. On it the way you first look (-z) is to the left and the canal is up;
// twelve of its points are about a metre.

const POINTS_A_METRE = 12;
const PLAN_MIDDLE = [900, 90];

// A place on the plan as [x, z] in metres.
export function planPlace(across, down) {
  return [(PLAN_MIDDLE[1] - down) / POINTS_A_METRE, (across - PLAN_MIDDLE[0]) / POINTS_A_METRE];
}

// A list of places on the plan.
export function planPath(points) {
  return points.map((point) => {
    return planPlace(point[0], point[1]);
  });
}

// Heights in metres. The water is the pond's own.
export const WATER = -0.2;
export const STREET = 2.3;
export const QUAY = 0.8;
export const COURT = 4.9;
export const MARKET = 3.7;
export const FAR_BANK = 9.2;
export const BED = -3.4;

// Where the sun stands: over the far side of the canal and a little behind, so that
// the banners' wall is lit and the garden's houses are dark against the light.
export const SUN_WAY = [0.6375, 0.5878, 0.498];

// The edge of the island along the canal, from the columns to the garden plaza.
export const SHORE = [[108, -330], [6, -104], [-13, -66], [-15, -58], [-13.5, -51]].concat(planPath([
  [345, 203], [372, 300], [393, 338], [436, 330], [414, 250], [395, 183], [500, 147], [590, 148], [656, 166], [715, 180], [752, 178], [782, 163], [815, 128], [850, 100], [885, 86], [925, 82], [990, 90], [1060, 104], [1138, 98],
  [1200, 68], [1212, 30], [1420, 105], [1407, 160], [1455, 190], [1500, 230], [1540, 290], [1600, 330], [1684, 354], [1684, 372], [1812, 402], [1812, 480], [1838, 496], [1814, 580], [1817, 740], [1888, 785], [1896, 812], [1812, 920], [1832, 985], [1802, 1056],
]));

// The far side of the canal: along the long wall to the twin bridge, and on from its
// other end round the island.
export const LONG_WALL = [[232, -330], [94, -66], [70, -21], [71, -4], [70, 12], [63, 30], [48, 46]];
export const TWIN_BRIDGE = { from: [48, 46], to: [28, 82] };
export const SOUTH_WALL = [[28, 82], [10, 104], [-22, 118], [-62, 124], [-108, 122], [-150, 110], [-262, 104]];
// The banks of the canal that goes on under the twin bridge.
export const BRANCH = { left: [[48, 46], [112, 78], [262, 132]], right: [[28, 82], [92, 120], [262, 206]] };

// Where the best known picture was taken, and the way it looks: over the canal, a
// little to the right of the way the plan runs.
const PICTURE_EYE = [-2.8, 4];
export const PICTURE_TURN = 0.48;
const AXIS = [Math.sin(PICTURE_TURN), -Math.cos(PICTURE_TURN)];
export const ACROSS = [Math.cos(PICTURE_TURN), Math.sin(PICTURE_TURN)];

// A place so many metres to the right of the middle of that picture, and so far away.
export function inPicture(right, away) {
  return [PICTURE_EYE[0] + AXIS[0] * away + ACROSS[0] * right, PICTURE_EYE[1] + AXIS[1] * away + ACROSS[1] * right];
}

// The wall with the banners and the bridge on both sides of it, in that picture's own
// measures: how far right things are, and how far away its front is.
export const BANNER_WALL = { left: -22.6, right: 8.4, front: 55, back: 84, top: 12.6 };
export const BANNER_BRIDGE = { away: 59, left: -40, right: 54 };

// Low ground at the water: the dock's quay and the terrace at the marina.
export const DOCK_QUAY = planPath([[395, 183], [500, 147], [590, 148], [612, 154], [606, 196], [590, 200], [592, 262], [470, 262], [436, 330], [414, 250]]);
export const MARINA_QUAY = planPath([[1200, 68], [1212, 30], [1420, 105], [1407, 160], [1388, 150], [1290, 104]]);

// Higher ground: the courts between the houses, and the quarter behind the market.
export const COURTS = planPath([
  [405, 468], [482, 452], [500, 470], [612, 470], [676, 466], [700, 500], [830, 505], [926, 486], [975, 480], [1000, 500], [1100, 500], [1240, 480], [1364, 490], [1364, 560], [1290, 576], [1262, 640], [1240, 740], [1166, 786],
  [1104, 790], [1086, 872], [1060, 965], [1040, 1010], [850, 960], [785, 935], [780, 870], [685, 815], [650, 880], [490, 840], [500, 760], [520, 750], [465, 735], [420, 620], [465, 590],
]);
export const MARKET_COURT = planPath([
  [1596, 492], [1632, 498], [1790, 538], [1812, 480], [1838, 496], [1814, 580], [1817, 740], [1888, 785], [1896, 812], [1812, 920], [1832, 985], [1802, 1056], [1640, 905], [1655, 860], [1550, 895], [1500, 852], [1512, 772], [1566, 690], [1530, 650], [1546, 590], [1590, 560],
]);

// The streets: their middles and half as wide, in metres.
export const STREETS = [
  { half: 4, path: planPath([[60, 520], [160, 468], [280, 412], [400, 372], [520, 352], [640, 350], [740, 372], [820, 398], [900, 400], [980, 372], [1060, 320], [1150, 282], [1240, 284], [1320, 318], [1382, 380], [1412, 470], [1400, 570], [1352, 670], [1270, 765], [1180, 850], [1126, 950], [1096, 1085]]) },
];
// Lawns.
export const LAWNS = [
  planPath([[605, 212], [660, 172], [715, 186], [755, 184], [790, 166], [822, 132], [856, 106], [890, 92], [925, 88], [990, 96], [1060, 110], [1130, 104], [1140, 210], [1078, 238], [1034, 160], [1010, 140], [940, 176], [900, 160], [800, 228], [780, 330], [700, 296], [600, 285]]),
  planPath([[1390, 180], [1450, 195], [1495, 236], [1535, 296], [1592, 336], [1560, 362], [1470, 356], [1420, 290], [1374, 250]]),
  planPath([[1060, 352], [1130, 326], [1205, 318], [1190, 352], [1078, 384]]),
];
const ROUND_LAWN = planPlace(618, 787);
export const COURT_TREE = { x: ROUND_LAWN[0], z: ROUND_LAWN[1], radius: 3.9 };

// The square stones of the path through the garden: from the street past the pot and
// along the canal to the marina house.
export const STEPPING_PATH = planPath([[762, 290], [770, 268], [768, 246], [778, 226], [792, 206], [806, 188], [818, 172], [836, 154], [848, 138], [866, 124], [884, 120], [904, 126], [922, 136], [942, 136], [962, 132], [982, 128], [1002, 128], [1022, 134], [1040, 142], [1056, 154], [1072, 166], [1088, 178]]);
export const POT = planPlace(870, 158);
export const TREE_BOX = planPlace(708, 243);

// The outlines of the houses. The outline runs the way it was read; look at it from
// above on the plan.
export const HOUSES = {
  dock: planPath([[482, 188], [590, 185], [592, 316], [552, 322], [488, 312], [470, 250]]),
  marina: planPath([[1146, 102], [1202, 66], [1290, 100], [1270, 206], [1250, 224], [1150, 214]]),
  marinaPorch: planPath([[1290, 100], [1384, 130], [1346, 232], [1258, 204]]),
  block: planPath([[960, 424], [1030, 366], [1076, 386], [1190, 356], [1216, 322], [1262, 326], [1318, 350], [1352, 388], [1364, 430], [1190, 470], [1176, 548], [1110, 530], [1012, 540], [974, 472]]),
  blockSouth: planPath([[1212, 488], [1364, 468], [1364, 582], [1290, 576], [1214, 534]]),
  red: planPath([[668, 430], [690, 408], [770, 428], [838, 446], [884, 440], [922, 430], [950, 470], [970, 530], [838, 546], [740, 530], [712, 480]]),
  stone: planPath([[484, 424], [600, 408], [612, 520], [500, 540]]),
  west: planPath([[446, 632], [570, 620], [586, 710], [560, 760], [520, 750], [466, 736]]),
  middle: planPath([[614, 600], [700, 576], [782, 600], [796, 704], [640, 712]]),
  round: planPath([[880, 606], [980, 610], [1022, 632], [1030, 668], [1010, 740], [880, 704]]),
  corner: planPath([[1086, 656], [1180, 626], [1256, 642], [1236, 740], [1164, 778], [1060, 756]]),
  green: planPath([[1454, 386], [1576, 378], [1582, 500], [1546, 590], [1470, 570]]),
  plaza: planPath([[1660, 374], [1808, 406], [1786, 538], [1632, 500]]),
  street: planPath([[1338, 746], [1420, 682], [1410, 642], [1480, 602], [1566, 690], [1440, 838]]),
  shop: planPath([[1200, 830], [1276, 786], [1310, 832], [1336, 814], [1358, 840], [1334, 896], [1290, 916], [1210, 884]]),
  gate: planPath([[1506, 850], [1560, 790], [1668, 816], [1654, 860], [1550, 894]]),
  kiosk: planPath([[1658, 628], [1728, 642], [1728, 684], [1700, 730], [1654, 700]]),
  rugs: planPath([[1000, 868], [1086, 882], [1080, 966], [1010, 950]]),
};
// The big house by the garden, step by step: the low wing along the canal, the high
// middle, the top room.
export const BIG_HOUSE = planPath([[796, 292], [802, 226], [826, 204], [924, 170], [946, 184], [1010, 142], [1032, 164], [1072, 236], [1000, 284], [946, 324], [910, 352], [822, 322]]);

// The thick walls that close the map on the city's side.
export const BOUNDS = [
  { path: planPath([[345, 306], [312, 214], [222, 288], [262, 346], [128, 404], [88, 470], [16, 528], [46, 606], [128, 566], [142, 598], [268, 546], [288, 512], [400, 464], [430, 520], [464, 590], [420, 620], [448, 660]]), height: 9 },
  { path: planPath([[520, 752], [492, 838], [652, 880], [686, 818], [780, 870], [786, 936], [850, 960], [1040, 1008], [1026, 1082], [1150, 1118], [1192, 928], [1230, 934], [1246, 998], [1298, 1022], [1336, 960], [1408, 1022], [1450, 940], [1540, 1012], [1622, 898], [1802, 1058]]), height: 10 },
];

// Whether a place is inside an outline of [x, z] corners.
export function isInside(outline, pointX, pointZ) {
  let inside = false;
  let previous = outline[outline.length - 1];
  for (const corner of outline) {
    if ((corner[1] > pointZ) !== (previous[1] > pointZ)) {
      const crossing = corner[0] + ((pointZ - corner[1]) / (previous[1] - corner[1])) * (previous[0] - corner[0]);
      if (pointX < crossing) {
        inside = !inside;
      }
    }
    previous = corner;
  }
  return inside;
}

// The land in three pieces, each as an outline: the island with what lies west of it,
// the bank across the canal, and the bank past the twin bridge.
const FAR = 262;
export const WEST_LAND = SHORE.concat([[-88, 82], [-150, 74], [-FAR, 66], [-FAR, -330]]);
export const EAST_LAND = LONG_WALL.concat(BRANCH.left.slice(1), [[FAR, FAR], [FAR, -330]]);
export const SOUTH_LAND = SOUTH_WALL.concat([[-FAR, FAR]], BRANCH.right.slice(1).reverse());

// Whether there is water at a place.
export function isCanal(pointX, pointZ) {
  if (Math.abs(pointX) > FAR || pointZ > FAR || pointZ < -330) {
    return false;
  }
  return !isInside(WEST_LAND, pointX, pointZ) && !isInside(EAST_LAND, pointX, pointZ) && !isInside(SOUTH_LAND, pointX, pointZ);
}

// The height of the ground at a place, or null over the water.
export function groundHeight(pointX, pointZ) {
  if (isInside(WEST_LAND, pointX, pointZ)) {
    if (isInside(COURTS, pointX, pointZ)) {
      return COURT;
    }
    if (isInside(MARKET_COURT, pointX, pointZ)) {
      return MARKET;
    }
    if (isInside(DOCK_QUAY, pointX, pointZ) || isInside(MARINA_QUAY, pointX, pointZ)) {
      return QUAY;
    }
    return STREET;
  }
  if (isCanal(pointX, pointZ)) {
    return null;
  }
  return FAR_BANK;
}
