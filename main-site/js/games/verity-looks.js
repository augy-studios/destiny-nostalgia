// The looks Verity gives its six guardians: real Ghost shells and real exotic
// helmets from Destiny 2, with the Bungie picture path of each, plus the bot
// names and the six guardian colours. Read once from Bungie's public manifest
// (DestinyInventoryItemLiteDefinition: itemTypeDisplayName "Ghost Shell", and
// "Helmet" with tierTypeName "Exotic"), then kept here as a plain list so the
// game needs no network call and replays always rebuild the same game.
// Each look is { name, icon } where icon is a path on bungie.net; the screen
// draws it with iconUrl() and falls back to the guardian's colour and initial.

export const LOOKS = {
  shells: [
    { name: "#Sponsored Shell", icon: "/common/destiny2_content/icons/818ec3bc8afe99d5544c08d84b8425c1.jpg" },
    { name: "Arc Shell", icon: "/common/destiny2_content/icons/7183e34724b793654dfbdac7c52cd478.jpg" },
    { name: "Bankjar Shell", icon: "/common/destiny2_content/icons/b328c9dd455fe52b98f788e5246dbcb2.jpg" },
    { name: "CLVS-241 Shell", icon: "/common/destiny2_content/icons/24b3e928b1abd624f43e9c42932d967c.jpg" },
    { name: "Clean Lines Shell", icon: "/common/destiny2_content/icons/d4d59bd17949a92489b685caabe25004.jpg" },
    { name: "Crimson Shell", icon: "/common/destiny2_content/icons/bc2c97e8bbf2867f5e5f0c451fe241c6.jpg" },
    { name: "Dolphin Wave Shell", icon: "/common/destiny2_content/icons/75f980382e8ac61a661a3bd3e2fa3cc1.jpg" },
    { name: "Experimental Pattern Shell", icon: "/common/destiny2_content/icons/6330e0756b405bb859049a9d19048f52.jpg" },
    { name: "Freyja Shell", icon: "/common/destiny2_content/icons/c5d3fc6f5326866f0d808364f13e6ebe.jpg" },
    { name: "Gyro Shell", icon: "/common/destiny2_content/icons/cb35793b7a76ae2689c521c6269c5ce4.jpg" },
    { name: "Hieratic Shell", icon: "/common/destiny2_content/icons/c68518c9d30ccc03d00eff465da4572b.jpg" },
    { name: "Iron Companionship Shell", icon: "/common/destiny2_content/icons/16e709c02f8f4ab7143962c4c2aaceb4.jpg" },
    { name: "Lantern Shell", icon: "/common/destiny2_content/icons/d49a27e5547332eab9d3afd54cd8b676.jpg" },
    { name: "M3-D1 Shell", icon: "/common/destiny2_content/icons/5cc8f62412d8a36620c181f77d6bf3b3.jpg" },
    { name: "Nucleus Shell", icon: "/common/destiny2_content/icons/2c604b49e282e555991e908e193f0ec4.jpg" },
    { name: "Pelagic Shell", icon: "/common/destiny2_content/icons/137354b88393baa815d8544c16e07192.jpg" },
    { name: "Promised End Shell", icon: "/common/destiny2_content/icons/95d0c715a7db1456ddd7e3e2d3ddb830.jpg" },
    { name: "Rimed Shell", icon: "/common/destiny2_content/icons/7c14ada47f4b37a0aae738f632c78852.jpg" },
    { name: "Seraph Shell", icon: "/common/destiny2_content/icons/44ae733c70d8d8dbe6dec0e6192dd997.jpg" },
    { name: "Spectroscopic Shell", icon: "/common/destiny2_content/icons/905c95eb622a76b7e3db4416c025a8a1.jpg" },
    { name: "Sweeper Shell", icon: "/common/destiny2_content/icons/687b1341db2f804f513de6a15971fc37.jpg" },
    { name: "Timeswept Shell", icon: "/common/destiny2_content/icons/b06045b42d86b39c156d33a93d85320d.jpg" },
    { name: "Tyrian Shell", icon: "/common/destiny2_content/icons/74c66ba84479f99b76c25c871cc68ebb.jpg" },
    { name: "Wanderer's Shell", icon: "/common/destiny2_content/icons/a2b8eba8615f948e6ebf6a75062885d0.jpg" },
  ],
  helmets: [
    { name: "An Insurmountable Skullfort", icon: "/common/destiny2_content/icons/182c1628fffa9de89fd27abcf04f2882.jpg" },
    { name: "Apotheosis Veil", icon: "/common/destiny2_content/icons/dab1f11f9397222c9cd83925f744bf86.jpg" },
    { name: "Assassin's Cowl", icon: "/common/destiny2_content/icons/51cdf5976d29b61a6800ad5f4d8b10d8.jpg" },
    { name: "Blight Ranger", icon: "/common/destiny2_content/icons/209d99f147c6d1a88812cebc4c0f2f92.jpg" },
    { name: "Cadmus Ridge Lancecap", icon: "/common/destiny2_content/icons/ed6d637a92b13503599f791d2ecba14a.jpg" },
    { name: "Celestial Nighthawk", icon: "/common/destiny2_content/icons/a7c3ee955c5e8b1c20122206d1bf60ff.jpg" },
    { name: "Crown of Tempests", icon: "/common/destiny2_content/icons/1e807547133b3d2e1ea680858cf09176.jpg" },
    { name: "Cyrtarachne's Facade", icon: "/common/destiny2_content/icons/cc4f9b05185e4430b6c0ca42cc7a5c1d.jpg" },
    { name: "Deimosuffusion", icon: "/common/destiny2_content/icons/8d4cf66f37462c79069095736a4d7bb0.jpg" },
    { name: "Eternal Warrior", icon: "/common/destiny2_content/icons/83255143cc395d2d15fef32bf435e229.jpg" },
    { name: "Eye of Another World", icon: "/common/destiny2_content/icons/f2099f4fcd39c3ed4f87ec55e05a68ea.jpg" },
    { name: "Felwinter's Helm", icon: "/common/destiny2_content/icons/885fcf7b139b369cb47f4548f1fb658f.jpg" },
    { name: "Foetracer", icon: "/common/destiny2_content/icons/5f9662bd35f3a32bedde179474ee8d07.jpg" },
    { name: "Graviton Forfeit", icon: "/common/destiny2_content/icons/8571524c477cee2fc3e2dedbaf7aa8bb.jpg" },
    { name: "Khepri's Horn", icon: "/common/destiny2_content/icons/c7da6c00a574bbadaec01099a3134626.jpg" },
    { name: "Knucklehead Radar", icon: "/common/destiny2_content/icons/a62c52b937c81cea80d6e67689748606.jpg" },
    { name: "Mask of Bakris", icon: "/common/destiny2_content/icons/d2fdd193c4536cbc9cdaa82e24b7125a.jpg" },
    { name: "Mask of Fealty", icon: "/common/destiny2_content/icons/75cd0f60c0c568b2a9071e05a76a6f2f.jpg" },
    { name: "Mask of the Quiet One", icon: "/common/destiny2_content/icons/7d8b21fd6a59e987a428548e66dca1b3.jpg" },
    { name: "One-Eyed Mask", icon: "/common/destiny2_content/icons/dd639fc06ad17e69915bf47295426ac0.jpg" },
    { name: "Precious Scars", icon: "/common/destiny2_content/icons/1a410b9325f5e155cd76286416c0269a.jpg" },
    { name: "Skull of Dire Ahamkara", icon: "/common/destiny2_content/icons/19137504db8dcd63bb852f5324bbbbb3.jpg" },
    { name: "The Stag", icon: "/common/destiny2_content/icons/0a1199008a6bf59ab699612b7035d79f.jpg" },
    { name: "Verity's Brow", icon: "/common/destiny2_content/icons/e3a0690cafbf8109a34231f70476c8a0.jpg" },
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

// The full address of a Bungie picture path, or an empty string when there is none.
export function iconUrl(path) {
  if (typeof path !== "string" || path.length === 0) {
    return "";
  }
  return "https://www.bungie.net" + path;
}
