// What Iatros's screen says: a hint for every advice of the view, a line for everything that
// happens, and the names of things. Nothing here touches the page.

export const AREA_WORDS = ["Upper", "Middle", "Lower"];
export const COLOUR_WORDS = { white: "White", blue: "Blue", red: "Red" };
export const LANE_WORDS = ["Left", "Straight", "Right"];
export const GRADE_WORDS = { perfect: "Perfect", good: "Good", early: "Early", late: "Late" };
const CUBE_NAMES = ["lowest", "middle", "top"];

const HINTS = {
  start: "Set your lag, then press Start.",
  settling: "Catch your breath.",
  minotaur: "Shoot the Minotaur. It's carrying a Chronon.",
  take: "Pick up the Chronons.",
  ring: "Jump through the ring to pour them in.",
  crystal: "The hourglass is full. Shoot the crystal under it.",
  plate: "Step on the glowing plate.",
  cube: "Shoot the cube when the count hits four.",
  jump: "Jump on a beat, to the side that's marked.",
  imps: "Shoot the Imps, or they'll knock you off the cube.",
  grab: "Hold the white cube.",
  holding: "Keep holding...",
  dodge: "He's about to stomp. Step back!",
  fire: "He's open! Shoot!",
  waitTeam: "The others are bringing the last ones.",
  waitPlate: "Wait by your pillar. The climber's nearly on the plate.",
  waitClimb: "Nice shot. Let the climber climb.",
  waitBuilders: "Get ready to jump. The others are shooting the cubes.",
  waitMinotaur: "The next Minotaur won't be long.",
  waitLand: "You're in the air. Wait till you land.",
  back: "A bot's covering for you. Press anything to take over.",
};

// "the middle area".
export function areaText(area) {
  return `the ${AREA_WORDS[area].toLowerCase()} area`;
}

export function capitalised(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "1 Chronon", "3 Chronons".
export function countText(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

// "-4 s" for the sand a slip cost.
export function lostText(milliseconds) {
  return `-${Math.round(milliseconds / 1000)} s`;
}

// What a missed four cost, as the end of a sentence. An empty glass has nothing left to lose.
function missText(start, lost) {
  if (Math.round(lost / 1000) === 0) {
    return `${start}.`;
  }
  return `${start}, and that's ${lostText(lost)} of sand.`;
}

// The line of advice for a view.
export function hintText(view) {
  if (view.hint === "run") {
    return `Run to ${areaText(view.hintArea)}.`;
  }
  if (view.hint === null || !Object.hasOwn(HINTS, view.hint)) {
    return "";
  }
  return HINTS[view.hint];
}

// "left, then straight, then left" for the platforms that hang there now.
export function wayText(view) {
  return view.platforms.map(({ lane }) => {
    return LANE_WORDS[lane].toLowerCase();
  }).join(", then ");
}

function pointsText(points) {
  return `${points.toLocaleString("en-GB")} points`;
}

// How a round ended, in words.
export function roundText(result) {
  const points = `${pointsText(result.base)}.`;
  if (result.outcome === "won") {
    if (result.reason === "sand") {
      return `The hourglass ran out, but you'd already cracked him. ${points}`;
    }
    return `He closes up again. ${points}`;
  }
  if (result.reason === "gather") {
    return `Out of time. The hourglass never filled up. ${points}`;
  }
  if (result.reason === "late") {
    return `Absolute Temporality ran out. You keep your ${points}`;
  }
  return `The hourglass stayed empty, and that's the round. You keep your ${points}`;
}

// What sand was lost, when a shot was early or late.
function slipText(event) {
  let text = GRADE_WORDS[event.grade];
  if (Math.round(event.lost / 1000) > 0) {
    text += `, ${lostText(event.lost)} of sand`;
  }
  return text;
}

// The line for the event of a view, as { text, isDanger, isSmall }, or null when there's nothing
// to say. `before` is the view before it.
export function eventText(event, view, before) {
  const isMine = event.seat === view.you && !view.isAway;
  const name = view.seats[event.seat].name;
  const isClimber = view.role === "climber" || view.role === "all";
  switch (event.kind) {
    case "poured":
      if (view.phase === "gather") {
        return { text: `Chronons flow into the hourglass. ${view.sand.poured} of ${view.sand.needed}.` };
      }
      if (view.phase === "damage") {
        return { text: "Chronons flow into the hourglass. He's open for longer." };
      }
      return { text: "Chronons flow into the hourglass. More sand!" };
    case "started":
      return { text: `Here's the count. The ${AREA_WORDS[view.lit].toLowerCase()} plate is lit. ${COLOUR_WORDS[view.colour]}.` };
    case "buff":
      if (isMine) {
        return { text: "You've got Absolute Temporality. Next, shoot on FOUR." };
      }
      return { text: `${name} has Absolute Temporality. Next, shoot on FOUR.` };
    case "shot":
      if (isMine) {
        return { text: `${GRADE_WORDS[event.grade]}. Your cube's in, now the others.` };
      }
      return { text: `${name} has shot. Your turn, on the same four!`, isSmall: true };
    case "formed": {
      let text = "Iatros loses control of phase space.";
      if (event.grade === "early" || event.grade === "late") {
        text = `${slipText(event)}. Not clean, but the platforms are up.`;
      }
      if (isClimber) {
        text += ` Jump ${wayText(view)}.`;
      }
      return { text };
    }
    case "tooEarly":
      return { text: missText("Far too early. Nothing broke", event.lost), isDanger: true };
    case "tooLate":
      return { text: missText("Far too late. Nothing broke", event.lost), isDanger: true };
    case "missing":
      return { text: `${missText("Somebody's pillar was left out", event.lost)} All together on the next four!`, isDanger: true };
    case "jump":
      if (isMine) {
        return { text: `${GRADE_WORDS[event.grade]}.` };
      }
      return null;
    case "stumble":
      if (isMine) {
        return { text: "Off the beat, so you stumbled. Listen for the next one." };
      }
      return null;
    case "fell":
      if (isMine) {
        return { text: "Wrong side! You drop back a platform." };
      }
      return { text: `${name} jumped to the wrong side.`, isSmall: true };
    case "swarm":
      return { text: "Swarm's gone. Now for the white cube." };
    case "stung":
      if (!isMine) {
        return { text: `The Imps got ${name}. Shoot them if you can!` };
      }
      if (before.grabUntil !== null) {
        return { text: "The Imps knocked you off the cube! Shoot them first.", isDanger: true };
      }
      return { text: "The Imps are on you. Shoot them!", isDanger: true };
    case "cube":
      if (view.level >= view.levels) {
        return { text: "That's all three cubes. Iatros is open!" };
      }
      return { text: `Cube held. The ${CUBE_NAMES[view.level]} cubes are next.` };
    case "neomutation":
      return { text: "The hourglass is empty! 12 seconds to pour in a Chronon!", isDanger: true };
    case "slam":
      if (event.seat === view.you) {
        return { text: "He stomped right on you. Up you get!", isDanger: true };
      }
      return { text: `He stomped on ${name}.`, isSmall: true };
    case "down":
      return { text: "Iatros is down! Lovely work, Guardian." };
    default:
      return null;
  }
}
