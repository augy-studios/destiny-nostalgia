// Explore: the paints of the Tower of Destiny 2.
import { KINDS } from "./tower-two-shades.js";

// How something is painted: what it is made of, its colour, and how open it is to the
// sky (1) or how deep indoors (0).
export function look(kind, colour, open = 1) {
  return { kind: KINDS[kind], colour, open };
}

// The paints that are used all over. Each takes how open the place is.
export const PAINTS = {
  concrete: (open = 1) => {
    return look("concrete", [0.51, 0.505, 0.5], open);
  },
  cast: (open = 1) => {
    return look("stone", [0.54, 0.51, 0.48], open);
  },
  shade: (open = 1) => {
    return look("concrete", [0.42, 0.42, 0.43], open);
  },
  court: (open = 1) => {
    return look("court", [0.5, 0.52, 0.56], open);
  },
  cobble: (open = 1) => {
    return look("cobble", [0.41, 0.32, 0.26], open);
  },
  pale: (open = 1) => {
    return look("paving", [0.62, 0.59, 0.54], open);
  },
  tiles: (open = 1) => {
    return look("tiles", [0.5, 0.6, 0.66], open);
  },
  brick: (open = 1) => {
    return look("brick", [0.45, 0.39, 0.33], open);
  },
  plaster: (open = 1) => {
    return look("plaster", [0.64, 0.63, 0.65], open);
  },
  ashlar: (open = 1) => {
    return look("ashlar", [0.6, 0.57, 0.54], open);
  },
  steel: (open = 1) => {
    return look("steel", [0.42, 0.43, 0.46], open);
  },
  dark: (open = 1) => {
    return look("steel", [0.26, 0.27, 0.31], open);
  },
  black: (open = 1) => {
    return look("steel", [0.15, 0.15, 0.18], open);
  },
  orange: (open = 1) => {
    return look("container", [0.76, 0.25, 0.1], open);
  },
  white: (open = 1) => {
    return look("container", [0.72, 0.72, 0.7], open);
  },
  blue: (open = 1) => {
    return look("steel", [0.14, 0.24, 0.56], open);
  },
  rail: (open = 1) => {
    return look("steel", [0.72, 0.2, 0.1], open);
  },
  redSteel: (open = 1) => {
    return look("steel", [0.62, 0.17, 0.14], open);
  },
  yellow: (open = 1) => {
    return look("steel", [0.84, 0.66, 0.13], open);
  },
  sail: (open = 1) => {
    return look("cloth", [0.72, 0.18, 0.09], open);
  },
  wood: (open = 1) => {
    return look("wood", [0.36, 0.25, 0.18], open);
  },
  grate: (open = 1) => {
    return look("grate", [0.4, 0.4, 0.42], open);
  },
  leaf: (open = 1) => {
    return look("leaf", [0.27, 0.37, 0.16], open);
  },
  glass: (open = 1) => {
    return look("glass", [0.2, 0.25, 0.3], open);
  },
};
