// Where each soundtrack track plays in the Destiny games: the tags in the admin's
// Soundtrack library, and what Fishing plays at a pond in that place
// (api/_lib/orbit-music.js). Pure data. Sources: assets-inbox/research/soundtrack/PLACES.md.
//
//   places   the tags, the main one first ("EDZ", "Orbit", "Vault of Glass")
//   isSure   true when a source says so, false for a good guess
//   kind     when it is heard: "explore" (roaming there), "combat", "menu"
//            (orbit, title screen, social spaces), "story" or "trailer",
//            or "jukebox" (only on the Tower's jukebox, so it is nobody's
//            background music)
// A track that isn't here is one nobody could place.
export const TRACK_PLACES = {
  "destiny-01": { places: ["Cutscene", "Tower"], isSure: true, kind: "story" }, // The Traveler
  "destiny-02": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // The Fallen
  "destiny-03": { places: ["Orbit"], isSure: true, kind: "menu" }, // Excerpt from The Hope
  "destiny-04": { places: ["Orbit"], isSure: true, kind: "menu" }, // Excerpt from The Ecstasy
  "destiny-05": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // The Warmind
  "destiny-06": { places: ["Title screen", "Orbit"], isSure: true, kind: "menu" }, // Guardian
  "destiny-07": { places: ["Tower"], isSure: true, kind: "menu" }, // The Tower
  "destiny-08": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // The Last Array
  "destiny-10": { places: ["Cosmodrome"], isSure: true, kind: "explore" }, // The Journey Home
  "destiny-11": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // First Challenge
  "destiny-13": { places: ["Tower"], isSure: false, kind: "menu" }, // Tranquility
  "destiny-14": { places: ["Orbit"], isSure: true, kind: "menu" }, // The Great Unknown
  "destiny-17": { places: ["Cosmodrome", "Crucible"], isSure: true, kind: "story" }, // Guardians Lost
  "destiny-18": { places: ["Tower", "Cutscene"], isSure: true, kind: "story" }, // Relic of Hope
  "destiny-19": { places: ["Cosmodrome", "Mars", "King's Fall"], isSure: true, kind: "story" }, // Departure
  "destiny-20": { places: ["Black Garden", "Title screen"], isSure: true, kind: "story" }, // Lost Horizons
  "destiny-22": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // Sepiks Prime
  "destiny-23": { places: ["Reef"], isSure: true, kind: "menu" }, // Traveler's Promise
  "destiny-26": { places: ["The Almighty"], isSure: true, kind: "story" }, // Untold Legends
  "destiny-27": { places: ["Mars"], isSure: true, kind: "combat" }, // Cabal Stomp
  "destiny-28": { places: ["Mars", "Prison of Elders"], isSure: true, kind: "combat" }, // Dust Giants
  "destiny-29": { places: ["Venus", "Vault of Glass", "Black Garden"], isSure: true, kind: "combat" }, // Ishtar Sink
  "destiny-30": { places: ["Moon", "Prison of Elders"], isSure: true, kind: "combat" }, // The World's Grave
  "destiny-31": { places: ["Mars"], isSure: true, kind: "story" }, // Exclusion Zone
  "destiny-32": { places: ["Cutscene"], isSure: true, kind: "story" }, // The Stranger
  "destiny-33": { places: ["Moon", "Crota's End", "King's Fall"], isSure: true, kind: "combat" }, // Temple of Crota
  "destiny-34": { places: ["Venus"], isSure: false, kind: "combat" }, // Eye of the Gate Lord
  "destiny-35": { places: ["Cosmodrome", "Prison of Elders"], isSure: true, kind: "combat" }, // The Hive
  "destiny-36": { places: ["Venus", "Vault of Glass"], isSure: true, kind: "combat" }, // The Collective
  "destiny-37": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // End of the Line
  "destiny-38": { places: ["Venus", "Vault of Glass"], isSure: true, kind: "combat" }, // The Vex
  "destiny-39": { places: ["Mars", "Prison of Elders"], isSure: true, kind: "combat" }, // Siege Dancers
  "destiny-40": { places: ["Vault of Glass"], isSure: true, kind: "combat" }, // Chronologies
  "destiny-41": { places: ["Loading screen"], isSure: true, kind: "menu" }, // Passage
  "destiny-42": { places: ["Black Garden"], isSure: false, kind: "combat" }, // Excerpt 2 from The Rose
  "destiny-43": { places: ["Black Garden"], isSure: true, kind: "combat" }, // Excerpt from The Union
  "destiny-44": { places: ["Cutscene"], isSure: true, kind: "story" }, // All Ends Are Beginnings
  "the-taken-king-01": { places: ["Title screen"], isSure: true, kind: "menu" }, // Path to Oryx
  "the-taken-king-02": { places: ["Dreadnaught", "Cutscene"], isSure: true, kind: "combat" }, // Regicide
  "the-taken-king-03": { places: ["Orbit"], isSure: true, kind: "menu" }, // Remembrance
  "the-taken-king-04": { places: ["Cosmodrome", "Prison of Elders"], isSure: true, kind: "combat" }, // Betrayer
  "the-taken-king-05": { places: ["Moon"], isSure: true, kind: "combat" }, // Shadow Thief
  "the-taken-king-06": { places: ["Phobos"], isSure: false, kind: "story" }, // The Coming War
  "the-taken-king-07": { places: ["Phobos", "Vault of Glass"], isSure: true, kind: "story" }, // Whispers
  "the-taken-king-08": { places: ["Phobos"], isSure: true, kind: "combat" }, // Visage of Oryx
  "the-taken-king-09": { places: ["Phobos"], isSure: true, kind: "story" }, // Exfiltrate
  "the-taken-king-11": { places: ["Dreadnaught", "King's Fall", "Title screen"], isSure: true, kind: "combat" }, // Into the Void
  "the-taken-king-12": { places: ["Orbit", "Crucible"], isSure: false, kind: "menu" }, // The Awoken
  "the-taken-king-13": { places: ["Prison of Elders"], isSure: true, kind: "combat" }, // Queen's Ransom
  "the-taken-king-15": { places: ["Dreadnaught"], isSure: true, kind: "explore" }, // Narthex
  "the-taken-king-16": { places: ["Dreadnaught"], isSure: false, kind: "combat" }, // The Court of Oryx
  "the-taken-king-17": { places: ["Orbit", "Cutscene"], isSure: true, kind: "menu" }, // Bow to No One
  "the-taken-king-18": { places: ["Venus"], isSure: false, kind: "combat" }, // Kell Rising
  "the-taken-king-19": { places: ["Mars"], isSure: false, kind: "story" }, // To Be a Warlock
  "the-taken-king-20": { places: ["Dreadnaught", "Cosmodrome"], isSure: true, kind: "combat" }, // Cabal Breach
  "the-taken-king-22": { places: ["Cutscene"], isSure: true, kind: "story" }, // Round Table
  "the-taken-king-23": { places: ["Dreadnaught", "Orbit"], isSure: true, kind: "explore" }, // All Part of the Plan
  "the-taken-king-24": { places: ["Crota's End"], isSure: true, kind: "combat" }, // Into the Pit
  "the-taken-king-26": { places: ["Prison of Elders"], isSure: true, kind: "combat" }, // Wolf Walker
  "the-taken-king-27": { places: ["Reef"], isSure: true, kind: "menu" }, // Traveler's Promise (reprise)
  "the-taken-king-28": { places: ["Moon", "Crota's End"], isSure: true, kind: "combat" }, // Soul of Crota
  "the-taken-king-29": { places: ["King's Fall", "Moon"], isSure: true, kind: "combat" }, // Deathsinger Dirge
  "the-taken-king-30": { places: ["King's Fall", "Dreadnaught"], isSure: true, kind: "combat" }, // Enemy of My Enemy
  "the-taken-king-31": { places: ["Cutscene"], isSure: true, kind: "story" }, // Send in the Cavalry
  "the-taken-king-32": { places: ["Dreadnaught"], isSure: true, kind: "explore" }, // The Dreadnaught
  "the-taken-king-33": { places: ["Cosmodrome", "Title screen"], isSure: true, kind: "combat" }, // The Taken
  "the-taken-king-34": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // Fallen S.A.B.E.R.
  "the-taken-king-36": { places: ["Venus", "Vault of Glass"], isSure: true, kind: "combat" }, // Ancient Walls
  "the-taken-king-37": { places: ["Reef"], isSure: false, kind: "menu" }, // Vestian Outpost
  "the-taken-king-38": { places: ["Mercury", "Cutscene"], isSure: true, kind: "story" }, // Hammer of Sol
  "the-taken-king-39": { places: ["Dreadnaught"], isSure: true, kind: "combat" }, // Dark Blade
  "the-taken-king-40": { places: ["Dreadnaught", "Title screen"], isSure: true, kind: "explore" }, // Transept
  "the-taken-king-41": { places: ["Dreadnaught", "King's Fall"], isSure: true, kind: "combat" }, // Taken Down
  "the-taken-king-42": { places: ["Cutscene"], isSure: true, kind: "story" }, // Fathers and Sons
  "the-taken-king-43": { places: ["Cosmodrome", "Venus", "King's Fall"], isSure: true, kind: "combat" }, // Long Live the King
  "the-taken-king-44": { places: ["King's Fall", "Dreadnaught"], isSure: true, kind: "combat" }, // Last Stand
  "the-taken-king-45": { places: ["Cutscene"], isSure: true, kind: "story" }, // The Sword
  "rise-of-iron-01": { places: ["Title screen", "Orbit"], isSure: true, kind: "menu" }, // Rise of Iron
  "rise-of-iron-02": { places: ["Orbit"], isSure: true, kind: "menu" }, // Elegy
  "rise-of-iron-03": { places: ["Plaguelands"], isSure: true, kind: "explore" }, // SIVA Swarm
  "rise-of-iron-05": { places: ["Wrath of the Machine"], isSure: true, kind: "combat" }, // Eyes Up
  "rise-of-iron-06": { places: ["Plaguelands"], isSure: true, kind: "explore" }, // Shadow of the Walker
  "rise-of-iron-07": { places: ["Iron Temple", "Cutscene"], isSure: true, kind: "story" }, // At Peace
  "rise-of-iron-08": { places: ["Iron Temple"], isSure: true, kind: "menu" }, // Requies Aeterna
  "rise-of-iron-09": { places: ["Iron Temple"], isSure: true, kind: "menu" }, // Efrideet
  "rise-of-iron-10": { places: ["Wrath of the Machine"], isSure: true, kind: "combat" }, // Siege Engine
  "rise-of-iron-11": { places: ["Plaguelands", "Iron Temple", "Crucible"], isSure: true, kind: "combat" }, // Ad Victoriam
  "rise-of-iron-12": { places: ["Plaguelands", "Iron Temple"], isSure: true, kind: "explore" }, // King of the Mountain
  "rise-of-iron-13": { places: ["Plaguelands"], isSure: true, kind: "combat" }, // The Wretched Eye
  "rise-of-iron-15": { places: ["Iron Temple", "Cutscene"], isSure: false, kind: "story" }, // Brave the Storm
  "rise-of-iron-16": { places: ["Wrath of the Machine", "Plaguelands"], isSure: true, kind: "combat" }, // The Archpriest
  "rise-of-iron-17": { places: ["Iron Temple"], isSure: true, kind: "combat" }, // Young Wolf
  "rise-of-iron-18": { places: ["Iron Temple"], isSure: true, kind: "story" }, // Ascension
  "rise-of-iron-19": { places: ["Plaguelands"], isSure: true, kind: "explore" }, // Lord's Watch
  "rise-of-iron-20": { places: ["Iron Temple", "Plaguelands", "Wrath of the Machine"], isSure: true, kind: "menu" }, // Forged in Flame
  "rise-of-iron-21": { places: ["Wrath of the Machine", "Plaguelands"], isSure: true, kind: "combat" }, // Iron Tomb
  "rise-of-iron-22": { places: ["Cosmodrome"], isSure: true, kind: "combat" }, // Sepiks Redux (feat. Misha Mansoor)
  "music-of-the-spheres-02": { places: ["Black Garden"], isSure: false, kind: "combat" }, // The Union
  "music-of-the-spheres-04": { places: ["Cutscene"], isSure: false, kind: "story" }, // The Tribulation
  "music-of-the-spheres-05": { places: ["Black Garden"], isSure: false, kind: "combat" }, // The Rose
  "music-of-the-spheres-06": { places: ["Orbit"], isSure: false, kind: "menu" }, // The Ecstasy
  "music-of-the-spheres-07": { places: ["Reef", "Cutscene"], isSure: false, kind: "story" }, // The Prison
  "music-of-the-spheres-08": { places: ["Orbit"], isSure: false, kind: "menu" }, // The Hope
  "hope-for-the-future-01": { places: ["Tower"], isSure: true, kind: "jukebox" }, // Hope for the Future
  "destiny-2-01": { places: ["Title screen", "Tower"], isSure: true, kind: "menu" }, // Inner Light
  "destiny-2-02": { places: ["Orbit", "Title screen"], isSure: true, kind: "menu" }, // Last Rite
  "destiny-2-03": { places: ["EDZ", "Tower"], isSure: true, kind: "explore" }, // Rise
  "destiny-2-04": { places: ["EDZ"], isSure: true, kind: "explore" }, // EDZ
  "destiny-2-05": { places: ["Tower", "EDZ"], isSure: true, kind: "combat" }, // Towerfall
  "destiny-2-07": { places: ["Orbit", "Tower", "The Almighty"], isSure: true, kind: "menu" }, // Forge Ahead
  "destiny-2-08": { places: ["The Almighty", "Orbit", "Tower"], isSure: true, kind: "combat" }, // Battle Stations
  "destiny-2-09": { places: ["Titan"], isSure: true, kind: "explore" }, // Utopia Fallen
  "destiny-2-10": { places: ["EDZ"], isSure: true, kind: "explore" }, // Lost Sector
  "destiny-2-11": { places: ["Last City", "Orbit", "Crucible"], isSure: true, kind: "story" }, // Journey
  "destiny-2-12": { places: ["Orbit", "Tower"], isSure: true, kind: "menu" }, // View from Orbit
  "destiny-2-13": { places: ["EDZ"], isSure: false, kind: "combat" }, // Red Legion
  "destiny-2-14": { places: ["Orbit"], isSure: true, kind: "menu" }, // New Dawn
  "destiny-2-15": { places: ["EDZ", "Tower"], isSure: true, kind: "explore" }, // What We Fight For
  "destiny-2-16": { places: ["Leviathan"], isSure: true, kind: "combat" }, // Leviathan
  "destiny-2-17": { places: ["Farm", "Orbit"], isSure: true, kind: "menu" }, // The Wilds
  "destiny-2-18": { places: ["Nessus", "Orbit"], isSure: true, kind: "combat" }, // Holliday
  "destiny-2-19": { places: ["Farm"], isSure: true, kind: "menu" }, // The Farm
  "destiny-2-20": { places: ["Cutscene"], isSure: true, kind: "story" }, // Be Brave
  "destiny-2-21": { places: ["EDZ"], isSure: false, kind: "combat" }, // Payback
  "destiny-2-22": { places: ["Tower"], isSure: true, kind: "story" }, // Homecoming
  "destiny-2-23": { places: ["Orbit", "Cutscene"], isSure: true, kind: "menu" }, // Traveler's Dream
  "destiny-2-24": { places: ["Io"], isSure: true, kind: "explore" }, // Ikora
  "destiny-2-25": { places: ["Nessus"], isSure: true, kind: "explore" }, // Nessus
  "destiny-2-26": { places: ["Leviathan"], isSure: true, kind: "combat" }, // The Hunted
  "destiny-2-27": { places: ["EDZ"], isSure: true, kind: "explore" }, // Pathfinder
  "destiny-2-28": { places: ["EDZ", "Cutscene"], isSure: false, kind: "story" }, // Spark
  "destiny-2-29": { places: ["EDZ"], isSure: true, kind: "explore" }, // Scavenger's Den
  "destiny-2-30": { places: ["Last City", "Leviathan"], isSure: true, kind: "combat" }, // Dominus Ghaul
  "destiny-2-31": { places: ["Tower", "Orbit", "Titan"], isSure: true, kind: "menu" }, // Riptide
  "destiny-2-32": { places: ["Titan"], isSure: true, kind: "explore" }, // Titan
  "destiny-2-33": { places: ["EDZ", "The Almighty"], isSure: false, kind: "combat" }, // Legion's March
  "destiny-2-36": { places: ["Orbit"], isSure: true, kind: "menu" }, // Into the Light
  "destiny-2-37": { places: ["Orbit", "Loading screen"], isSure: true, kind: "menu" }, // Voyage
  "destiny-2-38": { places: ["Nessus"], isSure: true, kind: "explore" }, // Arcadia
  "destiny-2-39": { places: ["Tower", "Last City"], isSure: true, kind: "combat" }, // No Mercy
  "destiny-2-40": { places: ["Io"], isSure: false, kind: "combat" }, // The Blight
  "destiny-2-41": { places: ["Orbit"], isSure: false, kind: "menu" }, // Guardian's Sacrifice
  "destiny-2-42": { places: ["EDZ"], isSure: true, kind: "combat" }, // Resist the Legion
  "destiny-2-43": { places: ["Tower"], isSure: false, kind: "menu" }, // Sanctuary
  "destiny-2-44": { places: ["Tower"], isSure: true, kind: "menu" }, // The Last City
  "forsaken-01": { places: ["Title screen", "Orbit", "Tower"], isSure: true, kind: "menu" }, // Forsaken
  "forsaken-02": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Fanatic
  "forsaken-03": { places: ["Orbit", "Cutscene"], isSure: true, kind: "menu" }, // Thin Line
  "forsaken-05": { places: ["Cutscene"], isSure: false, kind: "story" }, // Guns Blazin'
  "forsaken-06": { places: ["Tangled Shore"], isSure: true, kind: "explore" }, // Tangled Shore
  "forsaken-07": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Rifleman
  "forsaken-08": { places: ["Dreaming City", "Last Wish", "Shattered Throne"], isSure: true, kind: "explore" }, // Keep of Voices
  "forsaken-09": { places: ["Dreaming City", "Last Wish"], isSure: true, kind: "explore" }, // Watchtower
  "forsaken-10": { places: ["Tangled Shore", "Gambit"], isSure: true, kind: "combat" }, // The Machinist
  "forsaken-11": { places: ["Dreaming City"], isSure: true, kind: "explore" }, // The Dreaming City
  "forsaken-12": { places: ["Tangled Shore"], isSure: true, kind: "explore" }, // Scorned
  "forsaken-13": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Trickster
  "forsaken-14": { places: ["Dreaming City"], isSure: true, kind: "story" }, // Queen's Oracle
  "forsaken-15": { places: ["Dreaming City"], isSure: true, kind: "explore" }, // Of Starlight and the Dark
  "forsaken-16": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Rider
  "forsaken-17": { places: ["Last Wish", "Gambit", "Prison of Elders"], isSure: true, kind: "combat" }, // Shell of What Was
  "forsaken-18": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Hangman
  "forsaken-19": { places: ["Orbit", "Title screen"], isSure: true, kind: "menu" }, // The Man They Called Cayde
  "forsaken-20": { places: ["Orbit", "Dreaming City"], isSure: true, kind: "menu" }, // Darkness Gathers
  "forsaken-21": { places: ["Last Wish", "Prison of Elders", "Orbit"], isSure: true, kind: "combat" }, // Abomination
  "forsaken-22": { places: ["Orbit"], isSure: true, kind: "menu" }, // Guardian Down
  "forsaken-23": { places: ["Prison of Elders"], isSure: true, kind: "story" }, // Gunslinger
  "forsaken-24": { places: ["Dreaming City", "Shattered Throne"], isSure: true, kind: "explore" }, // Mists of Memory
  "forsaken-25": { places: ["Dreaming City", "Gambit"], isSure: true, kind: "explore" }, // Uncorrupted
  "forsaken-26": { places: ["Dreaming City"], isSure: true, kind: "explore" }, // Shaper of Wishes
  "forsaken-27": { places: ["Orbit", "Tower"], isSure: true, kind: "menu" }, // Fall of the Eliksni
  "forsaken-28": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Mindbender
  "forsaken-29": { places: ["Dreaming City", "Shattered Throne"], isSure: true, kind: "explore" }, // Accursed
  "forsaken-30": { places: ["Tangled Shore", "Cutscene"], isSure: true, kind: "explore" }, // Sacrifice
  "forsaken-31": { places: ["Tangled Shore"], isSure: true, kind: "combat" }, // The Mad Bomber
  "forsaken-32": { places: ["Gambit", "Prison of Elders"], isSure: true, kind: "combat" }, // Gambit
  "forsaken-annual-pass-01": { places: ["Scourge of the Past", "Last City"], isSure: true, kind: "combat" }, // Kell's Fury
  "forsaken-annual-pass-02": { places: ["Scourge of the Past"], isSure: true, kind: "combat" }, // The Forge
  "forsaken-annual-pass-03": { places: ["Zero Hour"], isSure: true, kind: "combat" }, // Spider Swarm
  "forsaken-annual-pass-04": { places: ["Scourge of the Past", "Last City"], isSure: true, kind: "explore" }, // Scourge of the Past
  "forsaken-annual-pass-05": { places: ["Zero Hour"], isSure: true, kind: "combat" }, // Siriks, Loyal to Eramis
  "forsaken-annual-pass-06": { places: ["Menagerie", "Leviathan"], isSure: true, kind: "combat" }, // The Menagerie
  "forsaken-annual-pass-07": { places: ["Zero Hour", "Last City"], isSure: true, kind: "combat" }, // Zero Hour
  "forsaken-annual-pass-08": { places: ["Menagerie", "Leviathan"], isSure: false, kind: "combat" }, // Beloved by Calus
  "forsaken-annual-pass-09": { places: ["Zero Hour"], isSure: false, kind: "story" }, // The Families
  "forsaken-annual-pass-10": { places: ["Crown of Sorrow", "Leviathan"], isSure: true, kind: "combat" }, // Crown of Sorrow
  "forsaken-annual-pass-11": { places: ["Crown of Sorrow"], isSure: true, kind: "combat" }, // Ghalran's Deception
  "forsaken-annual-pass-12": { places: ["Tribute Hall", "Leviathan"], isSure: true, kind: "story" }, // Bad Juju
  "shadowkeep-01": { places: ["Garden of Salvation", "Black Garden"], isSure: true, kind: "explore" }, // Eden
  "shadowkeep-02": { places: ["Title screen"], isSure: true, kind: "menu" }, // Shadowkeep
  "shadowkeep-03": { places: ["Moon"], isSure: false, kind: "combat" }, // Terroris Somnum
  "shadowkeep-04": { places: ["Orbit", "Tower"], isSure: true, kind: "menu" }, // Call to Arms
  "shadowkeep-05": { places: ["Orbit"], isSure: true, kind: "menu" }, // Whispers in the Dark
  "shadowkeep-06": { places: ["Moon"], isSure: true, kind: "combat" }, // Eye of the Storm
  "shadowkeep-07": { places: ["Orbit"], isSure: true, kind: "menu" }, // Dark Horizons
  "shadowkeep-08": { places: ["Moon"], isSure: true, kind: "explore" }, // Bloodline
  "shadowkeep-09": { places: ["Orbit"], isSure: true, kind: "menu" }, // Solitude
  "shadowkeep-10": { places: ["Moon", "Pit of Heresy"], isSure: true, kind: "explore" }, // Necropolis
  "shadowkeep-11": { places: ["Moon"], isSure: true, kind: "story" }, // Storm the Keep
  "shadowkeep-12": { places: ["Moon"], isSure: true, kind: "explore" }, // On the Hunt
  "shadowkeep-13": { places: ["Moon"], isSure: true, kind: "combat" }, // Hashladûn's Fall
  "shadowkeep-14": { places: ["Pit of Heresy", "Moon"], isSure: true, kind: "combat" }, // Unworthy
  "shadowkeep-15": { places: ["Moon"], isSure: true, kind: "explore" }, // Forgotten Wounds
  "shadowkeep-16": { places: ["Pit of Heresy"], isSure: true, kind: "combat" }, // Heretical Omen
  "shadowkeep-18": { places: ["Moon"], isSure: true, kind: "explore" }, // Escape the Abyss
  "shadowkeep-19": { places: ["Moon"], isSure: true, kind: "story" }, // Salvation
  "shadowkeep-20": { places: ["Moon"], isSure: true, kind: "combat" }, // Apparitions
  "shadowkeep-21": { places: ["Garden of Salvation", "Black Garden"], isSure: true, kind: "combat" }, // Temptation
  "shadowkeep-22": { places: ["Garden of Salvation", "Black Garden"], isSure: true, kind: "combat" }, // The Sanctified Mind
  "beyond-light-01": { places: ["Title screen"], isSure: false, kind: "menu" }, // Beyond Light
  "beyond-light-02": { places: ["Europa"], isSure: true, kind: "combat" }, // Fallen Empire
  "beyond-light-03": { places: ["Europa"], isSure: true, kind: "explore" }, // Frigid Tomb
  "beyond-light-04": { places: ["Deep Stone Crypt"], isSure: true, kind: "combat" }, // Reckless
  "beyond-light-05": { places: ["Orbit"], isSure: true, kind: "menu" }, // Reservations
  "beyond-light-06": { places: ["Deep Stone Crypt", "Orbit"], isSure: true, kind: "explore" }, // Deep Stone Lullaby
  "beyond-light-07": { places: ["Tower"], isSure: false, kind: "menu" }, // Perseverance
  "beyond-light-08": { places: ["Europa"], isSure: true, kind: "explore" }, // Trepidation
  "beyond-light-09": { places: ["Orbit"], isSure: true, kind: "menu" }, // Unveiled
  "beyond-light-10": { places: ["Europa"], isSure: true, kind: "explore" }, // Acceptance
  "beyond-light-11": { places: ["Orbit"], isSure: true, kind: "menu" }, // Reflection
  "beyond-light-12": { places: ["Tower"], isSure: false, kind: "menu" }, // Enlightened
  "beyond-light-13": { places: ["Europa"], isSure: false, kind: "unknown" }, // New Beginnings
  "beyond-light-14": { places: ["Tower", "Orbit"], isSure: false, kind: "menu" }, // Obsession
  "beyond-light-15": { places: ["Europa", "Deep Stone Crypt"], isSure: true, kind: "explore" }, // Buried Secrets
  "beyond-light-16": { places: ["Deep Stone Crypt"], isSure: true, kind: "combat" }, // Replicate
  "beyond-light-17": { places: ["Europa"], isSure: true, kind: "explore" }, // Europa
  "beyond-light-18": { places: ["Europa"], isSure: false, kind: "combat" }, // Peril Unknown
  "beyond-light-21": { places: ["Europa"], isSure: true, kind: "explore" }, // Wasteland
  "beyond-light-22": { places: ["Tower"], isSure: false, kind: "menu" }, // Second Thoughts
  "beyond-light-23": { places: ["Tower"], isSure: false, kind: "menu" }, // Legacy
  "beyond-light-24": { places: ["Europa"], isSure: true, kind: "explore" }, // Forbidden Knowledge
  "beyond-light-26": { places: ["Deep Stone Crypt"], isSure: true, kind: "combat" }, // Resistance
  "beyond-light-27": { places: ["Europa"], isSure: true, kind: "explore" }, // Whiteout
  "beyond-light-29": { places: ["Deep Stone Crypt"], isSure: true, kind: "explore" }, // Desolation
  "beyond-light-30": { places: ["Europa"], isSure: true, kind: "combat" }, // Reboot
  "beyond-light-31": { places: ["Deep Stone Crypt", "Orbit", "Eternity"], isSure: true, kind: "explore" }, // Athanasia
  "beyond-light-32": { places: ["Deep Stone Crypt"], isSure: true, kind: "combat" }, // Security Breach
  "beyond-light-33": { places: ["Campaign mission"], isSure: true, kind: "story" }, // Lament
  "beyond-light-34": { places: ["Deep Stone Crypt"], isSure: true, kind: "combat" }, // Look Within
  "the-witch-queen-01": { places: ["Title screen", "Orbit", "Throne World"], isSure: true, kind: "menu" }, // The Witch Queen
  "the-witch-queen-02": { places: ["Throne World"], isSure: true, kind: "explore" }, // Lucent World
  "the-witch-queen-03": { places: ["Throne World"], isSure: false, kind: "combat" }, // Aberrant Path
  "the-witch-queen-04": { places: ["Tower"], isSure: false, kind: "menu" }, // Hymn
  "the-witch-queen-05": { places: ["Throne World"], isSure: true, kind: "explore" }, // Threshold
  "the-witch-queen-06": { places: ["Throne World"], isSure: true, kind: "combat" }, // Trespass
  "the-witch-queen-07": { places: ["Tower"], isSure: false, kind: "menu" }, // Questioning the Light
  "the-witch-queen-08": { places: ["Throne World"], isSure: true, kind: "explore" }, // The Cunning
  "the-witch-queen-09": { places: ["Vow of the Disciple"], isSure: false, kind: "explore" }, // The Subjugated
  "the-witch-queen-10": { places: ["Orbit"], isSure: true, kind: "menu" }, // Hidden Truth
  "the-witch-queen-11": { places: ["Throne World"], isSure: false, kind: "explore" }, // Unseen
  "the-witch-queen-12": { places: ["Throne World"], isSure: true, kind: "combat" }, // King's Descent
  "the-witch-queen-13": { places: ["Throne World"], isSure: false, kind: "explore" }, // Reclamation
  "the-witch-queen-14": { places: ["Mars"], isSure: true, kind: "combat" }, // Revive and Reload
  "the-witch-queen-15": { places: ["Mars"], isSure: false, kind: "combat" }, // The Lure
  "the-witch-queen-16": { places: ["Throne World"], isSure: true, kind: "combat" }, // Seeking the Light
  "the-witch-queen-17": { places: ["Vow of the Disciple", "Throne World"], isSure: true, kind: "combat" }, // Harvest
  "the-witch-queen-18": { places: ["Vow of the Disciple"], isSure: true, kind: "combat" }, // Drown in the Deep
  "the-witch-queen-19": { places: ["Throne World"], isSure: true, kind: "story" }, // Lepidopterophobia
  "the-witch-queen-20": { places: ["Throne World"], isSure: true, kind: "combat" }, // Light Blade
  "the-witch-queen-21": { places: ["Europa"], isSure: false, kind: "combat" }, // Insurrection
  "the-witch-queen-22": { places: ["Vow of the Disciple"], isSure: true, kind: "combat" }, // The Deserving
  "the-witch-queen-23": { places: ["Throne World"], isSure: true, kind: "combat" }, // Underworld
  "the-witch-queen-24": { places: ["Throne World"], isSure: true, kind: "story" }, // Altar of Reflection
  "the-witch-queen-25": { places: ["Throne World"], isSure: true, kind: "explore" }, // Yours to Win
  "the-witch-queen-26": { places: ["Throne World"], isSure: true, kind: "combat" }, // Parasitic
  "the-witch-queen-27": { places: ["Throne World"], isSure: false, kind: "unknown" }, // Dark City
  "the-witch-queen-28": { places: ["Throne World"], isSure: false, kind: "explore" }, // Queen's Deception
  "the-witch-queen-29": { places: ["Throne World"], isSure: true, kind: "combat" }, // Fear Swells
  "the-witch-queen-30": { places: ["Throne World"], isSure: true, kind: "combat" }, // The Dethroned
  "the-witch-queen-31": { places: ["Vow of the Disciple"], isSure: true, kind: "combat" }, // The First Disciple
  "the-witch-queen-32": { places: ["Orbit"], isSure: true, kind: "menu" }, // The Witness
  "lightfall-01": { places: ["Title screen"], isSure: true, kind: "menu" }, // Lightfall
  "lightfall-03": { places: ["Farm"], isSure: true, kind: "menu" }, // All That Matters
  "lightfall-04": { places: ["Tower"], isSure: true, kind: "menu" }, // Distant Sky
  "lightfall-05": { places: ["Neomuna"], isSure: true, kind: "explore" }, // CloudArk
  "lightfall-06": { places: ["Neomuna"], isSure: true, kind: "combat" }, // At the Gates
  "lightfall-08": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Frontline
  "lightfall-09": { places: ["Cutscene"], isSure: true, kind: "story" }, // Service and Sacrifice
  "lightfall-10": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Herald of the Witness
  "lightfall-11": { places: ["Neomuna"], isSure: true, kind: "combat" }, // No Peace
  "lightfall-12": { places: ["Neomuna", "Vex Network"], isSure: true, kind: "combat" }, // Quantum Wilds
  "lightfall-13": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Discipline
  "lightfall-14": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Battle Ready
  "lightfall-15": { places: ["Root of Nightmares"], isSure: true, kind: "explore" }, // Taking Root
  "lightfall-16": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Forward Fleet
  "lightfall-17": { places: ["Black Garden"], isSure: true, kind: "combat" }, // Accelerant
  "lightfall-18": { places: ["Orbit", "Neomuna"], isSure: true, kind: "menu" }, // Tenebrium
  "lightfall-19": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Strength
  "lightfall-20": { places: ["H.E.L.M."], isSure: false, kind: "menu" }, // Solus
  "lightfall-21": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Resilience
  "lightfall-22": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Tyrant Overthrown
  "lightfall-23": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Ready to Roll
  "lightfall-24": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Momentum
  "lightfall-25": { places: ["Root of Nightmares"], isSure: true, kind: "explore" }, // Quickening
  "lightfall-26": { places: ["Root of Nightmares"], isSure: true, kind: "combat" }, // Renascence
  "lightfall-27": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Discovery
  "lightfall-28": { places: ["Root of Nightmares"], isSure: true, kind: "combat" }, // Syzygy
  "lightfall-29": { places: ["Root of Nightmares"], isSure: true, kind: "explore" }, // Dread
  "lightfall-30": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Light the Streets
  "lightfall-31": { places: ["Orbit", "Root of Nightmares"], isSure: true, kind: "menu" }, // Diffracted Truth
  "lightfall-32": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Unholy Alliance
  "lightfall-33": { places: ["Neomuna", "Vex Network"], isSure: true, kind: "combat" }, // HyperNet Current
  "lightfall-34": { places: ["Neomuna"], isSure: true, kind: "explore" }, // Desperate Measures
  "lightfall-35": { places: ["Root of Nightmares"], isSure: true, kind: "combat" }, // Scission
  "lightfall-36": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Hold the Line
  "lightfall-37": { places: ["Neomuna"], isSure: true, kind: "combat" }, // Breakthrough
  "lightfall-38": { places: ["Root of Nightmares"], isSure: true, kind: "combat" }, // Oneirophobia
  "the-final-shape-01": { places: ["Title screen"], isSure: false, kind: "menu" }, // The Final Shape
  "the-final-shape-02": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // The Pale Heart
  "the-final-shape-03": { places: ["Cutscene"], isSure: false, kind: "story" }, // Return to a Dream
  "the-final-shape-04": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Transmigration
  "the-final-shape-05": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Paracausal Mutilation
  "the-final-shape-06": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Burden of Sacrifice
  "the-final-shape-07": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Entropy
  "the-final-shape-08": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Prince of Devotion
  "the-final-shape-09": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Perseverate
  "the-final-shape-10": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Ritual Site
  "the-final-shape-11": { places: ["Orbit"], isSure: true, kind: "menu" }, // A Knife in the Garden
  "the-final-shape-12": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Meditation on Bravery
  "the-final-shape-13": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Scientific Obstinance
  "the-final-shape-14": { places: ["Pale Heart"], isSure: false, kind: "explore" }, // Surpass Infinity
  "the-final-shape-15": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Silver-Winged
  "the-final-shape-16": { places: ["Tower"], isSure: false, kind: "menu" }, // A Gentle Kingdom
  "the-final-shape-17": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Coruscate
  "the-final-shape-18": { places: ["Pale Heart", "Salvation's Edge"], isSure: true, kind: "explore" }, // Dissenter
  "the-final-shape-19": { places: ["Pale Heart", "Salvation's Edge"], isSure: true, kind: "combat" }, // Give Yourself to Darkness
  "the-final-shape-20": { places: ["Orbit"], isSure: true, kind: "menu" }, // Hope in Bloom
  "the-final-shape-21": { places: ["Salvation's Edge"], isSure: true, kind: "combat" }, // Herald of Finality
  "the-final-shape-22": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // Purgatorium
  "the-final-shape-23": { places: ["Pale Heart"], isSure: true, kind: "explore" }, // I See Fear
  "the-final-shape-24": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // The Dread
  "the-final-shape-25": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Salvation's Ruin
  "the-final-shape-26": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Cut Away
  "the-final-shape-27": { places: ["Salvation's Edge"], isSure: true, kind: "combat" }, // Metacarpus
  "the-final-shape-29": { places: ["Salvation's Edge"], isSure: true, kind: "combat" }, // First Knife
  "the-final-shape-30": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Stronger, Together
  "the-final-shape-31": { places: ["Salvation's Edge"], isSure: true, kind: "explore" }, // Cosmic Tides
  "the-final-shape-32": { places: ["Salvation's Edge"], isSure: true, kind: "combat" }, // Unmade
  "the-final-shape-33": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Cusp of Finality
  "the-final-shape-34": { places: ["Salvation's Edge"], isSure: true, kind: "explore" }, // Thresh
  "the-final-shape-35": { places: ["Salvation's Edge"], isSure: true, kind: "combat" }, // Precipice
  "the-final-shape-36": { places: ["Pale Heart"], isSure: true, kind: "combat" }, // Make Your Own Fate
  "the-final-shape-37": { places: ["Orbit", "Cutscene"], isSure: true, kind: "menu" }, // Only Echoes Remain
  "the-final-shape-38": { places: ["Cutscene"], isSure: true, kind: "story" }, // After All This Time
  "curse-of-osiris-warmind-01": { places: ["Mercury"], isSure: true, kind: "explore" }, // Garden World
  "curse-of-osiris-warmind-02": { places: ["Mercury", "Orbit"], isSure: true, kind: "explore" }, // Convergence, Part 1
  "curse-of-osiris-warmind-03": { places: ["Mercury"], isSure: false, kind: "combat" }, // Convergence, Part 2
  "curse-of-osiris-warmind-04": { places: ["Orbit"], isSure: true, kind: "menu" }, // The Wake
  "curse-of-osiris-warmind-05": { places: ["Mercury"], isSure: true, kind: "explore" }, // Mercury's Golden Age
  "curse-of-osiris-warmind-06": { places: ["Eater of Worlds"], isSure: true, kind: "combat" }, // Eater of Worlds
  "curse-of-osiris-warmind-07": { places: ["Orbit"], isSure: true, kind: "menu" }, // Tree of Probabilities
  "curse-of-osiris-warmind-08": { places: ["Infinite Forest"], isSure: true, kind: "explore" }, // Out of Time
  "curse-of-osiris-warmind-09": { places: ["Mercury"], isSure: true, kind: "explore" }, // Fields of Glass
  "curse-of-osiris-warmind-10": { places: ["Mercury"], isSure: true, kind: "explore" }, // All the Time in the World
  "curse-of-osiris-warmind-11": { places: ["Mars"], isSure: true, kind: "combat" }, // A God on Mars
  "curse-of-osiris-warmind-12": { places: ["Orbit", "H.E.L.M.", "Spire of the Watcher"], isSure: true, kind: "menu" }, // Warmind
  "curse-of-osiris-warmind-13": { places: ["Mars"], isSure: true, kind: "explore" }, // A Guardian's Past
  "curse-of-osiris-warmind-14": { places: ["Mars"], isSure: true, kind: "explore" }, // Valkyrie
  "curse-of-osiris-warmind-15": { places: ["Mars"], isSure: true, kind: "explore" }, // Hellas Basin
  "curse-of-osiris-warmind-16": { places: ["Mars"], isSure: true, kind: "explore" }, // The Frozen Horde
  "curse-of-osiris-warmind-17": { places: ["Mars"], isSure: true, kind: "explore" }, // Beneath the Ice
  "curse-of-osiris-warmind-18": { places: ["Spire of Stars"], isSure: true, kind: "combat" }, // A Traitor to the Empire
  "curse-of-osiris-warmind-19": { places: ["Mars"], isSure: true, kind: "combat" }, // Nokris
  "curse-of-osiris-warmind-20": { places: ["Mars"], isSure: false, kind: "explore" }, // Hive Extermination
  "curse-of-osiris-warmind-21": { places: ["Mars", "Gambit"], isSure: true, kind: "explore" }, // Silence and Shadow
  "whisper-of-the-worm-01": { places: ["The Whisper"], isSure: true, kind: "story" }, // Whisper of the Worm
  "whisper-of-the-worm-02": { places: ["The Whisper"], isSure: false, kind: "combat" }, // A Thousand Wings
  "prophecy-dungeon-01": { places: ["Prophecy"], isSure: true, kind: "explore" }, // Penumbra
  "prophecy-dungeon-02": { places: ["Prophecy"], isSure: true, kind: "explore" }, // Odyssey IX
  "prophecy-dungeon-03": { places: ["Prophecy"], isSure: true, kind: "combat" }, // Prophecy
  "season-of-plunder-02": { places: ["Ketchcrash"], isSure: false, kind: "combat" }, // With Full Sails
  "the-edge-of-fate-01": { places: ["Kepler"], isSure: false, kind: "combat" }, // An Invitation
  "the-edge-of-fate-02": { places: ["Kepler"], isSure: false, kind: "combat" }, // Dented Helmets and Bloody Teeth
  "the-edge-of-fate-03": { places: ["The Desert Perpetual"], isSure: true, kind: "combat" }, // Inside and Through
  "the-edge-of-fate-04": { places: ["Kepler"], isSure: false, kind: "combat" }, // The Grand Design
  "the-edge-of-fate-05": { places: ["Kepler"], isSure: false, kind: "combat" }, // Two Minutes Ahead
  "the-edge-of-fate-06": { places: ["Kepler"], isSure: true, kind: "combat" }, // The Linguist
  "the-edge-of-fate-07": { places: ["Kepler"], isSure: false, kind: "combat" }, // You Is An Idea You Had
  "the-edge-of-fate-08": { places: ["The Desert Perpetual"], isSure: true, kind: "combat" }, // They Who Manipulated You
  "the-edge-of-fate-09": { places: ["The Desert Perpetual"], isSure: true, kind: "combat" }, // Infinite Temporality
  "the-edge-of-fate-10": { places: ["Kepler"], isSure: false, kind: "combat" }, // Bring The Haul
  "the-edge-of-fate-11": { places: ["The Desert Perpetual"], isSure: true, kind: "combat" }, // Break What You Must
  "the-edge-of-fate-2-01": { places: ["Trailer"], isSure: true, kind: "trailer" }, // Dreamin' of the Past
  "the-edge-of-fate-2-03": { places: ["Kepler"], isSure: false, kind: "combat" }, // The Trickster (Remix)
  "the-edge-of-fate-2-05": { places: ["Nessus"], isSure: false, kind: "combat" }, // The Vex (Remix)
  "the-edge-of-fate-2-06": { places: ["EDZ"], isSure: true, kind: "combat" }, // The Hunted (Remix)
  "the-edge-of-fate-2-08": { places: ["Europa", "Kepler"], isSure: true, kind: "explore" }, // Frigid Tomb (Remix)
  "legacy-of-the-past-01": { places: ["Spire of the Watcher"], isSure: true, kind: "explore" }, // Prompt Critical
  "legacy-of-the-past-02": { places: ["Spire of the Watcher"], isSure: true, kind: "combat" }, // Spire Keeper
  "legacy-of-the-past-03": { places: ["Spire of the Watcher"], isSure: true, kind: "combat" }, // Pillory Protocol Inclusion
  "legacy-of-the-past-04": { places: ["Titan"], isSure: true, kind: "explore" }, // Beyond the Deep
  "legacy-of-the-past-05": { places: ["Titan"], isSure: true, kind: "combat" }, // Driven and Drowned
  "legacy-of-the-past-06": { places: ["Ghosts of the Deep"], isSure: true, kind: "combat" }, // Tomb of the Navigator
  "legacy-of-the-past-07": { places: ["Ghosts of the Deep"], isSure: true, kind: "combat" }, // Become Leviathan
  "legacy-of-the-past-08": { places: ["Seraph's Shield"], isSure: true, kind: "story" }, // Seraph in Flight (Remix)
  "legacy-of-the-past-09": { places: ["Seraph's Shield"], isSure: true, kind: "combat" }, // Revised Tactics (Remix)
  "legacy-of-the-past-10": { places: ["Warlord's Ruin"], isSure: true, kind: "explore" }, // Stronghold in Ruins
  "legacy-of-the-past-11": { places: ["Warlord's Ruin"], isSure: true, kind: "combat" }, // O Vengeance Mine
  "legacy-of-the-past-13": { places: ["Encore"], isSure: true, kind: "explore" }, // Fidelity Test
  "legacy-of-the-past-14": { places: ["Encore"], isSure: true, kind: "combat" }, // Conducting Violence
  "legacy-of-the-past-15": { places: ["Encore"], isSure: true, kind: "combat" }, // Choir of One
  "legacy-of-the-past-16": { places: ["Cutscene"], isSure: true, kind: "story" }, // Whirlwind Dirge (feat. Amelie Anna)
  "legacy-of-the-past-17": { places: ["Vesper's Host"], isSure: true, kind: "combat" }, // Abeyance Loop
  "legacy-of-the-past-18": { places: ["Vesper's Host"], isSure: true, kind: "combat" }, // Root Access
  "legacy-of-the-past-19": { places: ["Sundered Doctrine"], isSure: true, kind: "explore" }, // The Flain
  "legacy-of-the-past-20": { places: ["Sundered Doctrine"], isSure: false, kind: "combat" }, // Dreadful Harmony
  "legacy-of-the-past-21": { places: ["Sundered Doctrine"], isSure: true, kind: "combat" }, // Unsworn, Unloved, Erased
  "monument-of-triumph-01": { places: ["Sparrow Racing"], isSure: false, kind: "combat" }, // Jade Rabbit Rides Again
  "monument-of-triumph-02": { places: ["Sparrow Racing"], isSure: true, kind: "combat" }, // Rezzed
  "monument-of-triumph-03": { places: ["Sparrow Racing"], isSure: false, kind: "combat" }, // Running Light
  "monument-of-triumph-04": { places: ["Sparrow Racing"], isSure: false, kind: "combat" }, // Downforce
  "monument-of-triumph-08": { places: ["Sparrow Racing"], isSure: true, kind: "combat" }, // Momentum's Pride
  "monument-of-triumph-09": { places: ["Sparrow Racing"], isSure: true, kind: "combat" }, // Circuit Striders
  "monument-of-triumph-10": { places: ["Sparrow Racing"], isSure: true, kind: "combat" }, // Arcrunner
  "monument-of-triumph-11": { places: ["Sparrow Racing"], isSure: true, kind: "combat" }, // Midnight Lumos
  "monument-of-triumph-12": { places: ["Black Garden"], isSure: false, kind: "combat" }, // Undying Minds
  "monument-of-triumph-13": { places: ["Presage"], isSure: false, kind: "story" }, // The Voice on the Other Side
  "monument-of-triumph-14": { places: ["Presage"], isSure: true, kind: "story" }, // Presage
  "monument-of-triumph-15": { places: ["H.E.L.M."], isSure: true, kind: "menu" }, // At the War Table
  "monument-of-triumph-20": { places: ["Duality"], isSure: true, kind: "combat" }, // Emperor's Cerebellum
  "monument-of-triumph-21": { places: ["Eliksni Quarter"], isSure: true, kind: "menu" }, // Velask, Kelekh
  "monument-of-triumph-22": { places: ["Seraph's Shield"], isSure: true, kind: "explore" }, // Evening Starset
  "monument-of-triumph-2-01": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Headless March
  "monument-of-triumph-2-02": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Sneaking Suspicion
  "monument-of-triumph-2-03": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Stygian Chorus
  "monument-of-triumph-2-04": { places: ["The Dawning"], isSure: true, kind: "menu" }, // The Dawning Crystal
  "monument-of-triumph-2-05": { places: ["Crimson Days"], isSure: true, kind: "menu" }, // Fight Forever Together (Our Crimson Vow)
  "monument-of-triumph-2-06": { places: ["Solstice"], isSure: true, kind: "menu" }, // Eminence
  "monument-of-triumph-2-07": { places: ["The Revelry"], isSure: true, kind: "menu" }, // Vernal Growth
  "monument-of-triumph-2-08": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Bombastique
  "monument-of-triumph-2-09": { places: ["The Dawning"], isSure: true, kind: "menu" }, // New Day's Light
  "monument-of-triumph-2-10": { places: ["Crimson Days"], isSure: true, kind: "menu" }, // Will You Join My Fireteam
  "monument-of-triumph-2-11": { places: ["Guardian Games"], isSure: true, kind: "menu" }, // Light the Torch
  "monument-of-triumph-2-12": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // The Halls Between
  "monument-of-triumph-2-13": { places: ["The Dawning"], isSure: true, kind: "menu" }, // Making Merry
  "monument-of-triumph-2-14": { places: ["Guardian Games"], isSure: true, kind: "menu" }, // Champions' Anthem
  "monument-of-triumph-2-15": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Dance of the Departed
  "monument-of-triumph-2-16": { places: ["The Dawning"], isSure: true, kind: "menu" }, // Gjallardoodles' Hymn
  "monument-of-triumph-2-17": { places: ["Guardian Games"], isSure: true, kind: "menu" }, // Victory In Our Grasp
  "monument-of-triumph-2-18": { places: ["Solstice"], isSure: true, kind: "menu" }, // Luminesce
  "monument-of-triumph-2-19": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Right Behind You
  "monument-of-triumph-2-20": { places: ["The Dawning"], isSure: true, kind: "menu" }, // Eva's Cookbook
  "monument-of-triumph-2-21": { places: ["Guardian Games"], isSure: true, kind: "menu" }, // On the Podium
  "monument-of-triumph-2-22": { places: ["Solstice"], isSure: true, kind: "menu" }, // Bonfire Heart
  "monument-of-triumph-2-23": { places: ["Festival of the Lost"], isSure: true, kind: "menu" }, // Ancient Pumpkin Rituals
};

// Every place there is, with the other names a player may know it by: what can be picked
// when Soundtrack asks where a track plays. The names are kept in saved games and
// replays, so never rename or remove one; a new place can go anywhere in the list.
export const PLACES = [
  { name: "Black Garden", aliases: [] },
  { name: "Campaign mission", aliases: ["Story mission"] },
  { name: "Cosmodrome", aliases: ["Old Russia"] },
  { name: "Crimson Days", aliases: [] },
  { name: "Crota's End", aliases: ["CE"] },
  { name: "Crown of Sorrow", aliases: ["CoS"] },
  { name: "Crucible", aliases: ["PvP"] },
  { name: "Cutscene", aliases: ["Cinematic"] },
  { name: "Deep Stone Crypt", aliases: ["DSC"] },
  { name: "Dreadnaught", aliases: ["Dreadnought"] },
  { name: "Dreaming City", aliases: [] },
  { name: "Duality", aliases: [] },
  { name: "Eater of Worlds", aliases: ["EoW"] },
  { name: "EDZ", aliases: ["European Dead Zone"] },
  { name: "Eliksni Quarter", aliases: [] },
  { name: "Encore", aliases: ["Encore mission"] },
  { name: "Eternity", aliases: [] },
  { name: "Europa", aliases: [] },
  { name: "Farm", aliases: [] },
  { name: "Festival of the Lost", aliases: ["Halloween"] },
  { name: "Gambit", aliases: [] },
  { name: "Garden of Salvation", aliases: ["GoS"] },
  { name: "Ghosts of the Deep", aliases: [] },
  { name: "Guardian Games", aliases: [] },
  { name: "H.E.L.M.", aliases: [] },
  { name: "Infinite Forest", aliases: [] },
  { name: "Io", aliases: [] },
  { name: "Iron Temple", aliases: ["Felwinter Peak"] },
  { name: "Kepler", aliases: [] },
  { name: "Ketchcrash", aliases: [] },
  { name: "King's Fall", aliases: ["KF"] },
  { name: "Last City", aliases: ["The City"] },
  { name: "Last Wish", aliases: ["LW"] },
  { name: "Leviathan", aliases: [] },
  { name: "Loading screen", aliases: ["Travelling"] },
  { name: "Mars", aliases: [] },
  { name: "Menagerie", aliases: [] },
  { name: "Mercury", aliases: [] },
  { name: "Moon", aliases: ["Luna"] },
  { name: "Neomuna", aliases: ["Neptune"] },
  { name: "Nessus", aliases: [] },
  { name: "Orbit", aliases: [] },
  { name: "Pale Heart", aliases: ["Inside the Traveler"] },
  { name: "Phobos", aliases: [] },
  { name: "Pit of Heresy", aliases: [] },
  { name: "Plaguelands", aliases: [] },
  { name: "Presage", aliases: [] },
  { name: "Prison of Elders", aliases: ["Challenge of Elders"] },
  { name: "Prophecy", aliases: [] },
  { name: "Reef", aliases: ["Vestian Outpost"] },
  { name: "Root of Nightmares", aliases: ["RoN"] },
  { name: "Salvation's Edge", aliases: ["SE"] },
  { name: "Scourge of the Past", aliases: ["SotP"] },
  { name: "Seraph's Shield", aliases: ["Operation: Seraph's Shield"] },
  { name: "Shattered Throne", aliases: [] },
  { name: "Solstice", aliases: [] },
  { name: "Sparrow Racing", aliases: ["SRL"] },
  { name: "Spire of Stars", aliases: ["SoS"] },
  { name: "Spire of the Watcher", aliases: [] },
  { name: "Sundered Doctrine", aliases: [] },
  { name: "Tangled Shore", aliases: [] },
  { name: "The Almighty", aliases: [] },
  { name: "The Dawning", aliases: ["Christmas"] },
  { name: "The Desert Perpetual", aliases: [] },
  { name: "The Revelry", aliases: [] },
  { name: "The Whisper", aliases: ["Whisper of the Worm"] },
  { name: "Throne World", aliases: ["Savathun's Throne World"] },
  { name: "Titan", aliases: [] },
  { name: "Title screen", aliases: ["Main menu"] },
  { name: "Tower", aliases: [] },
  { name: "Trailer", aliases: ["Promo"] },
  { name: "Tribute Hall", aliases: [] },
  { name: "Vault of Glass", aliases: ["VoG"] },
  { name: "Venus", aliases: [] },
  { name: "Vesper's Host", aliases: [] },
  { name: "Vex Network", aliases: [] },
  { name: "Vow of the Disciple", aliases: ["VotD"] },
  { name: "Warlord's Ruin", aliases: [] },
  { name: "Wrath of the Machine", aliases: ["WotM"] },
  { name: "Zero Hour", aliases: [] },
];

// The tags of a track: { places, isSure, kind }, or null when nobody knows.
export function placesOfTrack(trackId) {
  if (!Object.hasOwn(TRACK_PLACES, trackId)) {
    return null;
  }
  return TRACK_PLACES[trackId];
}

// A place's name as it goes in an address: "Black Garden" is "black-garden".
export function placeSlug(place) {
  return place.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

// The places whose music plays at a pond in Fishing, so it can be had whole:
// the musicPlace of a pond in js/fishing/fish-data.js, or else its shortName. After
// those come the places of Explore's other maps (musicPlace in js/explore/places.js),
// and Mars, for the map there that borrows its music.
export const POND_PLACES = ["EDZ", "Nessus", "Throne World", "Black Garden", "Dreaming City", "Titan", "Europa", "Cosmodrome", "Venus",
  "Garden of Salvation", "Prophecy", "Eternity", "Kepler", "Last City", "Mercury", "Farm", "Neomuna", "Pale Heart",
  "Spire of the Watcher", "Deep Stone Crypt", "The Desert Perpetual", "Last Wish", "Sundered Doctrine", "Mars",
  "King's Fall", "Dreadnaught", "Root of Nightmares", "Vow of the Disciple", "Tower"];

// Where else to find music for the pond of a raid, a dungeon or a social space while
// none of its own is uploaded: the destination it is in. Prophecy's soundtrack isn't sold
// anywhere, so its pond has what is heard in Eternity, and on Kepler, whose story is
// about the Nine as well.
const NEARBY_PLACES = {
  "Garden of Salvation": ["Black Garden"],
  Prophecy: ["Eternity", "Kepler"],
  Farm: ["EDZ"],
  "Spire of the Watcher": ["Mars"],
  "Deep Stone Crypt": ["Europa"],
  "The Desert Perpetual": ["Kepler"],
  "Last Wish": ["Dreaming City"],
  "Sundered Doctrine": ["Throne World"],
  "Vow of the Disciple": ["Throne World"],
  Tower: ["Last City"],
  "King's Fall": ["Dreadnaught"],
  // Its own ship has no music apart from the raid, so it is that of the same story.
  "Root of Nightmares": ["Neomuna"],
};

// The slugs of those places, by the first place's slug. An empty list for a place that
// has none.
export function nearbyPlaceSlugs(slug) {
  for (const [place, destinations] of Object.entries(NEARBY_PLACES)) {
    if (placeSlug(place) === slug) {
      return destinations.map(placeSlug);
    }
  }
  return [];
}

// The tracks to play at the pond in a place, by its slug: everything heard
// there but trailers and the jukebox. An empty list for a place without a pond.
export function pondTrackIds(slug) {
  const place = POND_PLACES.find((candidate) => {
    return placeSlug(candidate) === slug;
  });
  if (place === undefined) {
    return [];
  }
  return Object.keys(TRACK_PLACES).filter((trackId) => {
    const { places, kind } = TRACK_PLACES[trackId];
    return places.includes(place) && kind !== "trailer" && kind !== "jukebox";
  });
}
