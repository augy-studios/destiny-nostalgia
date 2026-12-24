# Credits for the planet maps

Every map in this folder comes from pictures or measurements by NASA, JPL or the USGS that are in the public domain or free to use with credit, or was made for this game. Nessus and Kepler, worlds of Destiny that have no real photograph, are the exception: they are rebuilt from Bungie's own pictures, as their rows say. The Dreadnaught and the Leviathan have no maps, but are modelled after Bungie's pictures too. Each world's own file below gives, for every map, the source page, the exact file, the licence and what was changed.

NASA's media guidelines (https://www.nasa.gov/nasa-brand-center/images-and-media/) and JPL's image use policy (https://www.jpl.nasa.gov/jpl-image-use-policy/) ask to be named as the source. The game is not endorsed by NASA, JPL, the USGS or anyone else named here, and none of their logos is used.

| Worlds | Maps | Credit | Details |
|---|---|---|---|
| Earth | `earth-colour`, `earth-relief`, `earth-clouds`, `earth-lights` | NASA Earth Observatory. Clouds: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Observing System Data and Information System (EOSDIS)." | `credits-earth.md` |
| The sky | `milky-way`, and the stars in `js/play/space/star-catalogue.js` | NASA's Scientific Visualization Studio; the Bright Star Catalogue, served by NASA's HEASARC | `credits-earth.md` |
| The Moon | `moon-colour`, `moon-normal`, `moon-height` | NASA's Scientific Visualization Studio, LRO LROC and LOLA teams | `credits-rock-worlds.md` |
| Mercury | `mercury-colour`, `mercury-normal`, `mercury-height` | NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington, USGS Astrogeology; heights by K. J. Becker and others (2016) | `credits-rock-worlds.md` |
| Venus | `venus-colour` | NASA/JPL-Caltech | `credits-venus-sun-neptune.md` |
| The Sun | `sun-light`, `sun-edge`, `sun-corona` | Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams; corona NASA/Aubrey Gemignani | `credits-venus-sun-neptune.md` |
| Mars and Phobos | `mars-colour`, `mars-clouds`, `mars-normal`, `phobos-colour`, `phobos-shape` | NASA/JPL/USGS; NASA Goddard, MOLA team; clouds NASA/JPL/Malin Space Science Systems; Phobos by M. Wählisch and others (2010) and K. Willner and others (2010) | `credits-mars.md` |
| Jupiter, Io and Europa | `jupiter-colour`, `io-colour`, `io-normal`, `europa-colour`, `europa-normal` | NASA/JPL/Space Science Institute (Jupiter); NASA/JPL/USGS (Io and Europa) | `credits-jupiter.md` |
| Saturn and its rings | `saturn-colour`, `saturn-rings-lit`, `saturn-rings-dark`, `saturn-rings-opacity` | NASA/JPL/Space Science Institute; Cassini UVIS data from NASA's Planetary Data System | `credits-saturn.md` |
| Neptune | `neptune-colour` | NASA/JPL | `credits-venus-sun-neptune.md` |
| The Reef's round asteroids and the Kuiper belt | the other `-shape` files | NASA/JPL NAIF; NASA/Goddard/University of Arizona and USGS Astrogeology (Bennu); R. Gaskell (Eros and Itokawa) | `credits-small-bodies.md` |
| The Reef's broken slabs and violet light | `reef-slab-rock-shape`, `reef-block-rock-shape` | Made for this game. The Reef is a place in Destiny, © Bungie, Inc. This is a fan project, not endorsed by Bungie | `credits-reef.md` |
| Nessus | `nessus-cloud`, `nessus-ground`, `nessus-relief` | Rebuilt from pictures of Destiny 2, © Bungie, Inc., by way of Destinypedia. This is a fan project, not endorsed by Bungie | `credits-nessus.md` |
| The Dreadnaught and the Leviathan | none: both ships, the hole in Saturn's rings and the stars at the Leviathan are drawn in code (`js/play/space/dreadnaught-ship.js`, `leviathan-shape.js`, `leviathan-ship.js`) | Modelled by eye after pictures of Destiny and Destiny 2, © Bungie, Inc. No picture, model or other file of the games is used. This is a fan project, not endorsed by Bungie | `credits-saturn.md` |
| Kepler | `kepler-colour`, `kepler-normal` | Rebuilt from pictures of Destiny 2, © Bungie, Inc., by way of Destinypedia. This is a fan project, not endorsed by Bungie | `credits-kepler.md` |

In the game every real world is also colour-graded toward the mood Destiny gives it (`js/play/space/destiny-grades.js`), so the colours on screen are not NASA's. The map files themselves are not tinted: the notes on colour in the files named above are about the maps.

A number at the end of a file name is its width in pixels: up to 4096 for ultra quality, 2048 for high, and 1024 or 512 for medium and low.

Three.js (MIT) is in `vendor/three/` with its licence.
