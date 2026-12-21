# Destiny 2 fish (Season of the Deep)

Fish are NOT DestinyInventoryItemDefinition entries; they exist only as Triumph records under presentation node 1002011008 (Fishing). hash = null for that reason; recordHash is the record. flavorText/screenshot do not exist for them. Bungie manifest has no rarity or location for them; rarity is from Destinypedia, location from GamesRadar (see fish.json).

| Name | Rarity | Location | Puns on | Weapon in manifest | recordHash |
|---|---|---|---|---|---|
| At Least It's a Carp | Uncommon | Any | ? | False | 1136707388 |
| Cydonian Cichlid | Uncommon | Any | Cydonia-AR1 | True | 3775818187 |
| Hadrian Koi | Uncommon | Any | Hadrian-A | True | 1184450997 |
| Minueting Mackerel | Uncommon | Any | Minuet-42/Minuet-12 | True | 3081348702 |
| Aachen Cichlid | Rare | Any | Aachen-LR2 | True | 3821517233 |
| Agronatlantic Salmon | Rare | EDZ, Throne World | Agrona PR2/PR4 | True | 3998588662 |
| Allegrian Jack | Rare | Nessus | Allegro-34 | True | 305477331 |
| Azimuth Angelfish | Rare | EDZ | Azimuth DSu | True | 2310653154 |
| Chiron's Carp | Rare | EDZ, Throne World | ? | False | 3420416378 |
| Cuboid Cod | Rare | Nessus | Cuboid ARu | True | 1820537638 |
| Cup Bearer Catfish | Rare | Throne World | Cup-Bearer SA/2 | True | 2468256932 |
| Golden Trevallyhoo | Rare | EDZ, Nessus | ? | False | 583260973 |
| Gusevian Gar | Rare | Throne World | Guseva-C | True | 151832733 |
| Hardcase Haddock | Rare | EDZ, Nessus | ? | False | 2612359540 |
| Koi Cirrus | Rare | Throne World, Nessus | Psi Cirrus II | True | 3914115223 |
| Lamian Lobster | Rare | EDZ, Throne World | Lamia HC2 | True | 1099115065 |
| Madrugadan Mackerel | Rare | EDZ, Nessus | Madrugada SR2 | True | 4165738920 |
| Traxian Toad | Rare | Throne World, Nessus | Trax (Trax Arda II / Trax Dynia / Trax Lysis II) - inferred | True | 1504217571 |
| Cod Duello | Legendary | Nessus | Code Duello | True | 938043848 |
| Deafening Whisker | Legendary | Throne World | Deafening Whisper | True | 2440190801 |
| Drangelfish (Baroque) | Legendary | EDZ | Drang (Baroque) | True | 2295044628 |
| Galliard Trevally | Legendary | EDZ, Nessus | Galliard-42 | True | 3982872811 |
| Gnawing Hun Gar | Legendary | Throne World | Gnawing Hunger | True | 729316630 |
| Ignition Toad | Legendary | Throne World, Nessus | Ignition Code - inferred | True | 3824155546 |
| No Turning Jack | Legendary | Nessus | No Turning Back | True | 307419853 |
| Salvager's Salmon | Legendary | EDZ, Throne World | Salvager's Salvo | True | 4013700867 |
| Servant Lobster | Legendary | EDZ, Throne World | Servant Leader | True | 2811057884 |
| Temptation's Haddock | Legendary | EDZ, Nessus | Temptation's Hook | True | 686316983 |
| Aeonian Alpha-Betta | Exotic | EDZ | ? | False | 3215008487 |
| Kheprian Axehead | Exotic | EDZ at launch; later all three (see note) | ? | False | 3045091722 |
| Vexing Placoderm | Exotic | Nessus | ? | False | 4065264321 |
| Whispering Mothcarp | Exotic | Throne World | ? | False | 3821744120 |

## Fact-check notes (added by reviewer, 2026-12-21)
- Fish names and rarity tiers: Destinypedia Fishing Pond list (https://www.destinypedia.com/Fishing_Pond) matches the Bungie manifest records (all 32 names exist as DestinyRecordDefinition under node 1002011008, fetched from https://www.bungie.net/Platform/Destiny2/Manifest/DestinyRecordDefinition/<hash>/) and the ProGameTalk list (https://progametalk.com/destiny-2/exotic-fish-guide/). 4 Uncommon, 14 Rare, 10 Legendary, 4 Exotic = 32.
- Exotic names confirmed by three sources (Destinypedia, ProGameTalk, manifest). PC Gamer spells "Aeonian Alpha-Beta" (https://www.pcgamer.com/destiny-2-broken-blade-exotic-fish); the manifest spelling is "Aeonian Alpha-Betta".
- Locations of Rare/Legendary fish: GamesRadar table and the separate Gfinity per-pond lists (https://www.gfinityesports.com/article/destiny-2-all-fish-locations-exotic-legendary-more) agree fish for fish. Each pond has 8 Rare + 5 Legendary.
- Uncommon "Any": only GamesRadar gives a location for Uncommons (Gfinity's pond lists leave them out, and the manifest pond triumphs cover only "Rare or better"). Single source.
- Kheprian Axehead: GamesRadar and Gfinity (launch-era) say EDZ only ("At the time of writing, only the EDZ is dropping the exotic fish Kheprian Axehead"); PC Gamer (written later, after the Fishing Rally weeks) says "All destinations, no blade". Both can be true at different times; the later state is "all three".
- Pun sources for Exotic fish are not stated by any source fetched. Likely (unverified) inspirations: Whispering Mothcarp = Whisper of the Worm, Vexing Placoderm = Vex Mythoclast, Kheprian Axehead = Khepri's Horn/Sting, Aeonian Alpha-Betta = the Aeon gauntlets. Destinypedia trivia only confirms Gnawing Hun Gar = Gnawing Hunger and Drangelfish = Drang.
- Icons: every file in fish-icons/ is one of TWO generic triumph icons (md5 0d982b16... 200x200 and d2644073... 84x84, a plain white glyph). There is no per-fish art in the manifest; do not treat these as fish pictures.
- Size: the manifest triumph "We're Gonna Need a Bigger Tank" (record 3702051700) reads "Catch large fish at any Fish Pond. Fish must be at least 18kg to be considered large." So fish had a weight, and 18 kg was the "large" line.
