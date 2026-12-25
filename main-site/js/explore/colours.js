// colours.js: the seven colours an orb can have, named after Destiny's
// elements. Pure data without imports, so the page, the messages and the 3D
// scene can all read it. An index into COLOURS is what goes over the wire and
// into the saved options: never change the order.

// `hex` is the colour of the glow, `swatch` a CSS background for the round
// buttons and the lists. Prismatic has no single colour: its hex is only used
// where one is needed (its name, its party ring).
export const COLOURS = [
  { id: "solar", name: "Solar", hex: "#ff8a3c", swatch: "radial-gradient(circle at 50% 45%, #fff1d6 0 14%, #ff8a3c 48%, #c2410c 100%)" },
  { id: "arc", name: "Arc", hex: "#7ed4ff", swatch: "radial-gradient(circle at 50% 45%, #ffffff 0 14%, #7ed4ff 48%, #1c78b8 100%)" },
  { id: "void", name: "Void", hex: "#a77bff", swatch: "radial-gradient(circle at 50% 45%, #f3eaff 0 14%, #a77bff 48%, #4c1d95 100%)" },
  { id: "stasis", name: "Stasis", hex: "#5b8cff", swatch: "radial-gradient(circle at 50% 45%, #eef4ff 0 14%, #5b8cff 48%, #1e3a9c 100%)" },
  { id: "strand", name: "Strand", hex: "#46e08a", swatch: "radial-gradient(circle at 50% 45%, #eafff2 0 14%, #46e08a 48%, #0f7a43 100%)" },
  { id: "prismatic", name: "Prismatic", hex: "#f08ae0", swatch: "radial-gradient(circle at 50% 45%, #ffffff 0 14%, transparent 46%), conic-gradient(#ff7ac8, #b07bff, #6f8cff, #c78bff, #ff9ab0, #ff7ac8)" },
  { id: "light", name: "Light", hex: "#fff3d6", swatch: "radial-gradient(circle at 50% 45%, #ffffff 0 18%, #fff3d6 52%, #c9b88c 100%)" },
];

// The colour of somebody who hasn't picked one: Light.
export const DEFAULT_COLOUR = 6;

/** Gives a valid index into COLOURS: `value` when it is one, else the default. */
export function readColour(value) {
  if (Number.isInteger(value) && value >= 0 && value < COLOURS.length) {
    return value;
  }
  return DEFAULT_COLOUR;
}
