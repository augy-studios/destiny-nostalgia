# Destiny fishing clips download kit

This kit grabs just the audio from the bits of YouTube videos that should have the Destiny 2 fishing sounds. Each clip has up to 3 picks (#1 is the best bet; the others are backups).

**Important:** nobody could open the YouTube watch pages (they go to a bot check), so every timestamp comes from search-result data (video lengths, chapter markers and snippets). Nobody has listened to these. No isolated fishing SFX rip exists in the search results, so most picks are gameplay footage and the exact moments need checking by ear. "Commentary" is "unknown" unless the search data said otherwise.

## Easiest way

Run the script (steps below), then **attach the downloaded files straight into the Claude chat**. That is the simplest route. Uploading to GitHub is the alternative.

## 1. Install the two tools (once)

- **Windows:** in PowerShell run `winget install yt-dlp.yt-dlp` and `winget install Gyan.FFmpeg`, then close PowerShell.
- **Mac:** `brew install yt-dlp ffmpeg` (needs [Homebrew](https://brew.sh)).
- **Linux:** `pipx install yt-dlp` plus ffmpeg from your distro.

## 2. Run the script

1. Put `download-clips.sh` and `download-clips.bat` in a new empty folder.
2. **Windows:** double-click `download-clips.bat`. **Mac / Linux:** in Terminal run `bash download-clips.sh` from that folder.
3. Files land in a **destiny-fishing-clips** folder, named `<clip>__<pick>__<video id>__<start>-<end>.m4a`. Re-running skips files you already have; if some fail, update yt-dlp and run again.

## 3. Alternative: upload to GitHub

Go to https://github.com/augy-studios/destiny-nostalgia, open **assets-inbox**, click **Add file > Upload files**, drag the **destiny-fishing-clips** folder in, and commit.

## Heads-up

- The Helldiver Donkey and Ultraclocked videos are long compilations; expect to hunt for the clean moment. Guides with talking were left out.
- The Minecraft-sound video was not used; it has swapped, non-authentic audio.
- Sounds belong to Bungie and the videos to their creators. Credit the channels.

## The clips

Links jump to the start of each section.

| Clip | What sound | Video | Section | Why | Commentary |
|---|---|---|---|---|---|
| fishing-cast (#1) | Cast whoosh and plop | [Destiny 2 vs Warframe - Fishing](https://youtu.be/kr9Urtv9H9M?t=19) (Ultraclocked) | 0:19-0:38 | EDZ pond cast and bite with game audio, chapter "Destiny 2 - fishing in the European Dead Zone"; no commentary | none |
| fishing-cast (#2) | Cast whoosh and plop | [Destiny 2 EDZ Fish Catching Speedrun WR [0:21]](https://youtu.be/ukbQG4nw_tQ?t=0) (velentium) | 0:00-0:25 | Whole 25s EDZ speedrun: cast, bite, hook, catch back to back | unknown |
| fishing-cast (#3) | Cast whoosh and plop | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=10) (Helldiver Donkey) | 0:10-2:10 | Repeated casts in the first Nessus chapter of a long ASMR session | unknown |
| fishing-bite (#1) | Bite alert as the lure goes under | [Destiny 2 EDZ FISH CATCH SPEEDRUN WR [0:30]](https://youtu.be/KOzoNKjGcr4?t=0) (velentium) | 0:00-0:33 | Short EDZ run with a bite and instant hook | unknown |
| fishing-bite (#2) | Bite alert as the lure goes under | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=1920) (Helldiver Donkey) | 32:00-40:00 | Second Nessus chapter (32:00-40:55) with many bite alerts | unknown |
| fishing-bite (#3) | Bite alert as the lure goes under | [Destiny 2: Fishing in Nessus](https://youtu.be/ZY4c0R-SDOg?t=0) (Rah-Del) | 0:00-0:30 | 30s Nessus fishing clip, likely bite and catch | unknown |
| fishing-hook (#1) | Pressing to hook / reel (Perfect Catch) | [Perfect catch](https://youtu.be/SOwLW3LbBBY?t=0) (Tizby Extra's) | 0:00-0:11 | 11s Perfect Catch clip, hook press timing | unknown |
| fishing-hook (#2) | Pressing to hook / reel (Perfect Catch) | [Destiny 2 EDZ Fish Catching Speedrun WR [0:21]](https://youtu.be/ukbQG4nw_tQ?t=0) (velentium) | 0:00-0:25 | Presses to hook right at the bite, close to Perfect Catch | unknown |
| fishing-hook (#3) | Pressing to hook / reel (Perfect Catch) | [Cistern Fishing Pond Location & Perfect Catches (Nessus \| Destiny 2: Season Of The Deep)](https://youtu.be/gaviLe4qte8?t=0) (arkangelofkaos) | 0:00-2:20 | Nessus Cistern pond with Perfect Catches; may have voiceover or text | unknown |
| fishing-catch (#1) | Fish landing and pickup chime (exotic fanfare in the exotic picks) | [Vexing Placoderm Drop (Exotic Fish) [Destiny 2]](https://youtu.be/Z5j1Rnj0isk?t=0) (Tengu) | 0:00-0:15 | 15s Vexing Placoderm exotic fish catch (Nessus), dedicated clip | unknown |
| fishing-catch (#2) | Fish landing and pickup chime (exotic fanfare in the exotic picks) | [Destiny 2: Unbelievable Fishing Moments](https://youtu.be/jkQ1Qr2MQrE?t=0) (Funmax Show) | 0:00-1:00 | Two exotic fish caught within seconds, so two exotic fanfares | unknown |
| fishing-catch (#3) | Fish landing and pickup chime (exotic fanfare in the exotic picks) | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=3150) (Helldiver Donkey) | 52:30-58:25 | EDZ chapter with common, rare and legendary catches and pickup chimes | unknown |
| fishing-ambience (#1) | Pond ambience and bobber in water (EDZ, Nessus, Throne World) | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=10) (Helldiver Donkey) | 0:10-10:00 | Nessus (Cistern) pond ambience, chapter "Nessus" 0:10- | unknown |
| fishing-ambience (#2) | Pond ambience and bobber in water (EDZ, Nessus, Throne World) | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=600) (Helldiver Donkey) | 10:00-20:00 | Throne World (Miasma) pond ambience, chapter starts 10:00 | unknown |
| fishing-ambience (#3) | Pond ambience and bobber in water (EDZ, Nessus, Throne World) | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=1260) (Helldiver Donkey) | 21:00-31:00 | EDZ (Outskirts) pond ambience, chapter starts 21:00 | unknown |
| fishing-miss (#1) | Empty hook / missed catch window | [Destiny 2 vs Warframe - Fishing](https://youtu.be/kr9Urtv9H9M?t=144) (Ultraclocked) | 2:24-2:29 | Chapter "missing the catch time-window in Destiny" shows a miss; no commentary | none |
| fishing-miss (#2) | Empty hook / missed catch window | [1 hour of Destiny 2 fishing ASMR occasionally broken up by public events](https://youtu.be/83oCJ517lCs?t=2455) (Helldiver Donkey) | 40:55-50:00 | Long Throne World fishing chapter; empty-hook misses likely but not confirmed | unknown |
| fishing-miss (#3) | Empty hook / missed catch window | [Casual Fishing in Throne World 'Quantity Over Quality' - Destiny 2](https://youtu.be/EveVWisZVwg?t=0) (Luke_Voidwalker) | 0:00-3:00 | 3 min casual Throne World fishing; a miss is not confirmed | unknown |
| fishing-music (#1) | Area music at the pond (EDZ, Nessus, Throne World) | [EDZ (Ambient) - Destiny 2 OST](https://youtu.be/2q4dWKUooTg?t=0) (Destiny Music Archive) | 0:00-3:28 | EDZ ambient track for the Outskirts pond (fan archive upload) | none |
| fishing-music (#2) | Area music at the pond (EDZ, Nessus, Throne World) | [Destiny 2 Original Soundtrack - Track 25 - Nessus](https://youtu.be/vu1UndnuC70?t=0) (Bungie) | 0:00-3:29 | Official Bungie OST Nessus track for the Cistern pond | none |
| fishing-music (#3) | Area music at the pond (EDZ, Nessus, Throne World) | [Destiny 2: The Witch Queen Original Soundtrack - Track 02 - Lucent World](https://youtu.be/0GZNwp3yXPY?t=0) (Destiny 2) | 0:00-3:17 | Official Witch Queen OST Lucent World, Throne World pond; 9qcvPMOxQYA is an ambient alternative | none |
