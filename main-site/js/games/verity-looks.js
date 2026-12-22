// The looks Verity gives its six guardians: real Ghost shells and real exotic
// helmets from Destiny 2, plus the bot names and the six guardian colours.
// The names and pictures come from Bungie's public manifest
// (DestinyInventoryItemLiteDefinition: itemTypeDisplayName "Ghost Shell", and
// "Helmet" with tierTypeName "Exotic"). Each icon was saved once into the
// site's own images/verity/looks/ folder, so the game needs no network call
// to Bungie and replays always rebuild the same game.
// Each look is { name, icon } where icon is the path of the site's picture;
// the screen shows it as a blob: picture (data-picture) and falls back to the
// guardian's colour and initial.

export const LOOKS = {
  shells: [
    { name: "#Sponsored Shell", icon: "/images/verity/looks/sponsored-shell.webp" },
    { name: "Arc Shell", icon: "/images/verity/looks/arc-shell.webp" },
    { name: "Bankjar Shell", icon: "/images/verity/looks/bankjar-shell.webp" },
    { name: "CLVS-241 Shell", icon: "/images/verity/looks/clvs-241-shell.webp" },
    { name: "Clean Lines Shell", icon: "/images/verity/looks/clean-lines-shell.webp" },
    { name: "Crimson Shell", icon: "/images/verity/looks/crimson-shell.webp" },
    { name: "Dolphin Wave Shell", icon: "/images/verity/looks/dolphin-wave-shell.webp" },
    { name: "Experimental Pattern Shell", icon: "/images/verity/looks/experimental-pattern-shell.webp" },
    { name: "Freyja Shell", icon: "/images/verity/looks/freyja-shell.webp" },
    { name: "Gyro Shell", icon: "/images/verity/looks/gyro-shell.webp" },
    { name: "Hieratic Shell", icon: "/images/verity/looks/hieratic-shell.webp" },
    { name: "Iron Companionship Shell", icon: "/images/verity/looks/iron-companionship-shell.webp" },
    { name: "Lantern Shell", icon: "/images/verity/looks/lantern-shell.webp" },
    { name: "M3-D1 Shell", icon: "/images/verity/looks/m3-d1-shell.webp" },
    { name: "Nucleus Shell", icon: "/images/verity/looks/nucleus-shell.webp" },
    { name: "Pelagic Shell", icon: "/images/verity/looks/pelagic-shell.webp" },
    { name: "Promised End Shell", icon: "/images/verity/looks/promised-end-shell.webp" },
    { name: "Rimed Shell", icon: "/images/verity/looks/rimed-shell.webp" },
    { name: "Seraph Shell", icon: "/images/verity/looks/seraph-shell.webp" },
    { name: "Spectroscopic Shell", icon: "/images/verity/looks/spectroscopic-shell.webp" },
    { name: "Sweeper Shell", icon: "/images/verity/looks/sweeper-shell.webp" },
    { name: "Timeswept Shell", icon: "/images/verity/looks/timeswept-shell.webp" },
    { name: "Tyrian Shell", icon: "/images/verity/looks/tyrian-shell.webp" },
    { name: "Wanderer's Shell", icon: "/images/verity/looks/wanderers-shell.webp" },
  ],
  helmets: [
    { name: "An Insurmountable Skullfort", icon: "/images/verity/looks/an-insurmountable-skullfort.webp" },
    { name: "Apotheosis Veil", icon: "/images/verity/looks/apotheosis-veil.webp" },
    { name: "Assassin's Cowl", icon: "/images/verity/looks/assassins-cowl.webp" },
    { name: "Blight Ranger", icon: "/images/verity/looks/blight-ranger.webp" },
    { name: "Cadmus Ridge Lancecap", icon: "/images/verity/looks/cadmus-ridge-lancecap.webp" },
    { name: "Celestial Nighthawk", icon: "/images/verity/looks/celestial-nighthawk.webp" },
    { name: "Crown of Tempests", icon: "/images/verity/looks/crown-of-tempests.webp" },
    { name: "Cyrtarachne's Facade", icon: "/images/verity/looks/cyrtarachnes-facade.webp" },
    { name: "Deimosuffusion", icon: "/images/verity/looks/deimosuffusion.webp" },
    { name: "Eternal Warrior", icon: "/images/verity/looks/eternal-warrior.webp" },
    { name: "Eye of Another World", icon: "/images/verity/looks/eye-of-another-world.webp" },
    { name: "Felwinter's Helm", icon: "/images/verity/looks/felwinters-helm.webp" },
    { name: "Foetracer", icon: "/images/verity/looks/foetracer.webp" },
    { name: "Graviton Forfeit", icon: "/images/verity/looks/graviton-forfeit.webp" },
    { name: "Khepri's Horn", icon: "/images/verity/looks/khepris-horn.webp" },
    { name: "Knucklehead Radar", icon: "/images/verity/looks/knucklehead-radar.webp" },
    { name: "Mask of Bakris", icon: "/images/verity/looks/mask-of-bakris.webp" },
    { name: "Mask of Fealty", icon: "/images/verity/looks/mask-of-fealty.webp" },
    { name: "Mask of the Quiet One", icon: "/images/verity/looks/mask-of-the-quiet-one.webp" },
    { name: "One-Eyed Mask", icon: "/images/verity/looks/one-eyed-mask.webp" },
    { name: "Precious Scars", icon: "/images/verity/looks/precious-scars.webp" },
    { name: "Skull of Dire Ahamkara", icon: "/images/verity/looks/skull-of-dire-ahamkara.webp" },
    { name: "The Stag", icon: "/images/verity/looks/the-stag.webp" },
    { name: "Verity's Brow", icon: "/images/verity/looks/veritys-brow.webp" },
  ],
};

// Short, friendly names for the bots (the human players keep their own).
export const BOT_NAMES = [
  "Bram", "Juno", "Kit", "Mara", "Otto", "Pia", "Rex", "Sol", "Tess", "Vik", "Wren", "Zed",
];

// Six colours that stay easy to tell apart (one per guardian, 0 to 5).
export const GUARDIAN_COLOURS = [
  "#3b82f6", "#f59e0b", "#10b981", "#ef4444", "#a855f7", "#14b8a6",
];

// The site path of a look's picture, or an empty string when there is none.
// Only the site's own picture paths are passed on.
export function iconUrl(path) {
  if (typeof path !== "string" || !path.startsWith("/images/verity/looks/")) {
    return "";
  }
  return path;
}
