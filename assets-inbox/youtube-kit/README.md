# Destiny clips download kit

This kit grabs just the audio from the bits of YouTube videos that have the sounds we need, so you don't have to round up a fireteam to record them yourself. Each clip has 1 to 4 picks (#1 is the best bet; the others are backups).

## 1. Install the two tools (once)

You need **yt-dlp** (the downloader) and **ffmpeg** (it cuts and converts the audio).

- **Windows:** open PowerShell and run
  `winget install yt-dlp.yt-dlp` and then `winget install Gyan.FFmpeg`.
  Close PowerShell afterwards so Windows picks them up.
- **Mac:** install [Homebrew](https://brew.sh) if you don't have it, then in Terminal run
  `brew install yt-dlp ffmpeg`
- **Linux:** `pipx install yt-dlp`, plus ffmpeg from your distro (for example `sudo apt install ffmpeg`).

Optional: if yt-dlp warns about a "JavaScript runtime", install Deno too (`winget install DenoLand.Deno` or `brew install deno`). It helps yt-dlp keep up with YouTube.

## 2. Run the script

1. Make a new empty folder (say, on your Desktop) and put `download-clips.sh` and `download-clips.bat` in it.
2. **Windows:** double-click `download-clips.bat`.
   **Mac / Linux:** open Terminal, type `cd ` (with a space), drag the folder onto the window, press Enter, then run `bash download-clips.sh`.
3. Let it run. There are 47 sections, about 2 hours of audio altogether, so give it a while. When it's done it prints a summary.

Everything lands in a **destiny-clips** folder next to the script. Files are named `<clip>__<pick>__<video id>__<start>-<end>.m4a`, for example `oracle-shatter__1__PjsF2sjCXXE__0.00-0.40.m4a`.

If some fail, run `yt-dlp -U` (or `brew upgrade yt-dlp` / `winget upgrade yt-dlp.yt-dlp` / `pipx upgrade yt-dlp`) and run the script again. It skips files you already have, so only the missing ones download.

The files are m4a rather than wav on purpose: as wav they'd come to well over 1 GB, and GitHub's website won't take files over 25 MB. As m4a the whole folder is roughly 150 MB and every file fits.

## 3. Send them over

Easiest: attach the files straight into the Claude chat. Send them in a few batches if there are a lot.

Or upload them to GitHub:
1. Go to https://github.com/augy-studios/destiny-nostalgia and make sure the branch menu says **main**.
2. Click into the **assets-inbox** folder.
3. Click **Add file > Upload files**.
4. Drag the whole **destiny-clips** folder onto the page (drag the folder itself, so it stays a folder).
5. Leave "Commit directly to the main branch" ticked and click **Commit changes**.

Either way, the clips get trimmed and levelled from there.

## Sounds with no pick

These have no clip of their own, so there's nothing in the folder for them:

- **wrong / tick / tap** (UI deny buzz, cursor-hover tick, menu select click): there's no dedicated video. They should all be in the director-ui picks, especially #2, the 22-minute Aegis Mind UI sound video.
- **Verity statue shape change:** no dedicated video either. It should turn up in the verity-dissect picks.
- **Planet sphere textures, and the Sun / Kuiper / heliopause art:** these are pictures, not sounds, so YouTube can't help. Keep the current ones.

## Heads-up before you use them

- Nobody has listened to these yet. Some are long raid sections, a few may have voice chat, and the guide videos (Fallout Plays, Ascendant Nomad, Toadsmoothie, Mactics) have someone talking over them, so expect to hunt for a clean moment.
- The sounds belong to Bungie and the videos to their creators. Keep them to the fan site and credit the channels.

## The clips

Links jump straight to the start of each section.

| Clip | What sound | Video | Section |
|---|---|---|---|
| jumpship-launch (#1) | Jumpship launch: engine spool, jump and warp-tunnel hum (flight-short / -medium / -long) | [PS5 Destiny 2 Load Times. PS5 Optimised](https://youtu.be/7MzYRlX_d1E?t=0) (MickeyF_K_NMouse) | 0:00-4:13 |
| jumpship-launch (#2) | Jumpship launch: engine spool, jump and warp-tunnel hum (flight-short / -medium / -long) | [(PS5) Destiny 2: Loading into The Tower from Orbit](https://youtu.be/QlbEuR3NGHY?t=0) (Tboytheasian) | 0:00-0:45 |
| jumpship-launch (#3) | Jumpship launch: engine spool, jump and warp-tunnel hum (flight-short / -medium / -long) | [1 minute straight of the sounds of a jumpship in Destiny 2](https://youtu.be/hcfXns7iJGE?t=0) (MajCorpsie) | 0:00-1:01 |
| orbit-arrive (#1) | The thud as the ship drops out of warp into orbit (arrive) | [Destiny 2 - Let's go back to Orbit](https://youtu.be/FGRdqVI5sqk?t=0) (Carlos R.) | 0:00-0:36 |
| orbit-arrive (#2) | The thud as the ship drops out of warp into orbit (arrive) | [PS5 Destiny 2 Load Times. PS5 Optimised](https://youtu.be/7MzYRlX_d1E?t=0) (MickeyF_K_NMouse) | 0:00-4:13 |
| orbit-arrive (#3) | The thud as the ship drops out of warp into orbit (arrive) | [Destiny 2 Forsaken - Load into orbit on PS4 Pro - SSD vs HDD](https://youtu.be/5JCZGwaG2Pc?t=0) (grymlego) | 0:00-1:56 |
| director-ui (#1) | Director / menu UI sounds: accept blip, deny buzz, hover tick, select tap | [Juan Pablo Uribe - Destiny 2 Sound Design Reel (2025)](https://youtu.be/Vr8TK30jg8k?t=467) (Juan Pablo Uribe) | 7:47-8:52 |
| director-ui (#2) | Director / menu UI sounds: accept blip, deny buzz, hover tick, select tap | [Destiny 2 SFX \| User Interface and Menu Sounds [Crucible, Ghost, Engrams, Loot, Inventory, & More]](https://youtu.be/llJ6Wezt6Kg?t=0) (Aegis Mind) | 0:00-22:03 |
| objective-complete (#1) | Triumph or bounty-complete ping (correct) | [Destiny 2: All Bones of Hefnd Lore Collectibles - Warlord's Ruin Dungeon Quest Guide](https://youtu.be/LZ-e-_8dDDQ?t=318) (Ninja Pups) | 5:18-5:44 |
| objective-complete (#2) | Triumph or bounty-complete ping (correct) | [Bounty "Challenge: Secret Secrets" - How To Complete (Week 1) [Destiny 2 Forsaken]](https://youtu.be/dlj7Di7rxu4?t=0) (Esoterickk) | 0:00-2:15 |
| activity-complete (#1) | Encounter / strike complete swell | [The Vault of Glass Full Raid - No Commentary \| Destiny 2 (PS5/4K)](https://youtu.be/lifIgqBBdBM?t=420) (Boredom Defense Network) | 7:00-8:15 |
| activity-complete (#2) | Encounter / strike complete swell | [Vault of Glass (D2) - 5-man Full Raid - No Commentary](https://youtu.be/o9fEHgltMjQ?t=840) (SpaceTruckin') | 14:00-15:50 |
| activity-complete (#3) | Encounter / strike complete swell | [Destiny 2 Strike PVE Gameplay (No Commentary)](https://youtu.be/X2Zv6-MuMxs?t=570) (Gaming Without Commentary) | 9:30-11:22 |
| team-wipe (#1) | "Your Light Fades Away" wipe stinger | [Destiny 2 SFX - Your Light Fades Away Wipe Screen Stinger Sound Effects](https://youtu.be/vhk_C7vvJa8?t=0) (Aegis Mind) | 0:00-1:25 |
| team-wipe (#2) | "Your Light Fades Away" wipe stinger | [Destiny 2 (Sound Effect) \| Your Light Fades Away/Respawning Restricted](https://youtu.be/H0JDr7rkMbo?t=0) (Arivzse) | 0:00-0:43 |
| orbit-music (#1) | Orbit music to cut into a loop | [Journey (Vanilla Orbit) - Destiny 2 OST](https://youtu.be/dDzocu6nDjE?t=0) (Destiny Music Archive) | 0:00-3:52 |
| orbit-music (#2) | Orbit music to cut into a loop | [Destiny 2 Original Soundtrack - Track 12 - View from Orbit](https://youtu.be/Rz9yfvrqNnA?t=0) (Bungie) | 0:00-2:19 |
| orbit-music (#3) | Orbit music to cut into a loop | [10 Years of Destiny and Destiny 2 Orbit Music](https://youtu.be/BS_TC4_Z6DU?t=0) (Destiny 2) | 0:00-1:34 |
| oracle-shatter (#1) | Oracle glass-shatter burst | [Solo Oracles (Vault of Glass) [Season of the Lost]](https://youtu.be/PjsF2sjCXXE?t=0) (Newo) | 0:00-0:40 |
| oracle-shatter (#2) | Oracle glass-shatter burst | [My First Solo Oracles Clear \| Vault of Glass](https://youtu.be/916-49vmtYg?t=11) (Flawless Victory) | 0:11-0:40 |
| oracle-shatter (#3) | Oracle glass-shatter burst | [oracles destroyed sound](https://youtu.be/I5JPBKnmAzE?t=0) (Uru) | 0:00-0:06 |
| oracle-shatter (#4) | Oracle glass-shatter burst | [Vault Of Glass Raid: TEMPLAR BOSS FIGHT! (No Commentary) - Destiny 2](https://youtu.be/tP2N0SQx4B8?t=0) (Rudex The Invincible) | 0:00-1:47 |
| marked-for-negation (#1) | Negation detonation when an oracle survives (wipe) | [Solo VoG Oracle by Sound FAILED attempt.](https://youtu.be/1HrudMr21ac?t=150) (LatinGuy) | 2:30-4:31 |
| marked-for-negation (#2) | Negation detonation when an oracle survives (wipe) | [Master Vog WRONG ORACLE](https://youtu.be/RCHH5Hogljs?t=0) (Callegok) | 0:00-0:49 |
| marked-for-negation (#3) | Negation detonation when an oracle survives (wipe) | [Destiny \| Vault Of Glass Oracle Fail](https://youtu.be/GRPGKu2f2A4?t=0) (Putin Pudding) | 0:00-0:29 |
| oracles-complete (#1) | Oracles round / encounter clear swell | [My First Solo Oracles Clear \| Vault of Glass](https://youtu.be/916-49vmtYg?t=266) (Flawless Victory) | 4:26-5:36 |
| oracles-complete (#2) | Oracles round / encounter clear swell | [The Vault of Glass Full Raid - No Commentary \| Destiny 2 (PS5/4K)](https://youtu.be/lifIgqBBdBM?t=365) (Boredom Defense Network) | 6:05-8:10 |
| oracles-complete (#3) | Oracles round / encounter clear swell | [Solo Vault of Glass - Full Raid [Episode Heresy]](https://youtu.be/R0CArEUn2JE?t=940) (Esoterickk) | 15:40-17:45 |
| oracle-round-reference (#1) | A full oracle round to listen to (reference) | [Destiny 2 VOG Oracles sound and location](https://youtu.be/WDb0bHP8cC8?t=0) (Sephiroth Cloud) | 0:00-0:36 |
| oracle-round-reference (#2) | A full oracle round to listen to (reference) | [Solo Oracles (Vault of Glass) [Season of the Lost]](https://youtu.be/PjsF2sjCXXE?t=155) (Newo) | 2:35-3:40 |
| verity-pickup (#1) | Verity: picking up / dropping a shape | [Salvation's Edge Raid: 4TH ENCOUNTER "SEE BEYOND" VERITY! (No Commentary) - Destiny 2](https://youtu.be/jr8kXQyp3nA?t=0) (Rudex The Invincible) | 0:00-3:00 |
| verity-pickup (#2) | Verity: picking up / dropping a shape | [Salvation's Edge Full Raid - No Commentary \| Destiny 2 (PS5/4K)](https://youtu.be/OR3gma_7IsI?t=1527) (Boredom Defense Network) | 25:27-28:27 |
| verity-pickup (#3) | Verity: picking up / dropping a shape | [Destiny 2 SFX \| Salvations Edge Raid Sound Effects](https://youtu.be/RVIuz0sMPyM?t=0) (Aegis Mind) | 0:00-8:16 |
| verity-dissect (#1) | Verity: dissection at the statues, statue shape change, success chime | [Salvation's Edge Raid, forth encounter - Verity -, dissector's pov, Destiny 2](https://youtu.be/-5lhFdeouqs?t=0) (Felwinter) | 0:00-3:00 |
| verity-dissect (#2) | Verity: dissection at the statues, statue shape change, success chime | [Trio Flawless Verity (Dissector POV)](https://youtu.be/lZXh2t_Xmgs?t=0) (Syoss) | 0:00-4:28 |
| verity-dissect (#3) | Verity: dissection at the statues, statue shape change, success chime | [Destiny 2 Salvation's Edge, Verity: How to do Dissection (main room)](https://youtu.be/VGmDVzVOnrg?t=0) (Reece McKay) | 0:00-1:01 |
| verity-inside (#1) | Verity: inside-room sounds (shape swaps) | [How to ACTUALLY Do 4th Encounter in Salvation's Edge Raid](https://youtu.be/WOFpDrdUkqA?t=60) (Fallout Plays) | 1:00-4:00 |
| verity-inside (#2) | Verity: inside-room sounds (shape swaps) | [Verity, Explained For Beginners (Salvation's Edge 4th Encounter)](https://youtu.be/ukEp_O74KEM?t=109) (Ascendant Nomad) | 1:49-4:49 |
| verity-inside (#3) | Verity: inside-room sounds (shape swaps) | [Salvation's Edge Raid: 4TH ENCOUNTER "SEE BEYOND" VERITY! (No Commentary) - Destiny 2](https://youtu.be/jr8kXQyp3nA?t=0) (Rudex The Invincible) | 0:00-3:00 |
| verity-complete (#1) | Verity encounter clear | [Salvation's Edge Raid: 4TH ENCOUNTER "SEE BEYOND" VERITY! (No Commentary) - Destiny 2](https://youtu.be/jr8kXQyp3nA?t=501) (Rudex The Invincible) | 8:21-11:21 |
| verity-complete (#2) | Verity encounter clear | [Salvation's Edge - Full Raid & Ending - No Commentary](https://youtu.be/8rpyOQdlqtE?t=3520) (SpaceTruckin') | 58:40-1:01:40 |
| verity-complete (#3) | Verity encounter clear | [World's First Duo Flawless Verity](https://youtu.be/0bvb1DpAuP4?t=745) (TheSnazzzyRock) | 12:25-13:20 |
| verity-wipe (#1) | Verity fail / wipe | [How *NOT* To Beat SALVATION'S EDGE! \| Destiny 2 The Final Shape](https://youtu.be/D6wTpVoeyos?t=1702) (Toadsmoothie) | 28:22-36:22 |
| verity-wipe (#2) | Verity fail / wipe | [How ANYONE Can Beat The Salvation's Edge Raid (Full Guide)](https://youtu.be/sqH5Km9EwhE?t=0) (Mactics) | 0:00-0:40 |
| verity-wipe (#3) | Verity fail / wipe | [Destiny 2 SFX - Your Light Fades Away Wipe Screen Stinger Sound Effects](https://youtu.be/vhk_C7vvJa8?t=0) (Aegis Mind) | 0:00-1:25 |
| verity-reference (#1) | Verity footage to watch and screenshot (reference) | [Verity, Explained For Beginners (Salvation's Edge 4th Encounter)](https://youtu.be/ukEp_O74KEM?t=109) (Ascendant Nomad) | 1:49-5:00 |
| verity-reference (#2) | Verity footage to watch and screenshot (reference) | [Verity, Explained For Beginners (Salvation's Edge 4th Encounter)](https://youtu.be/ukEp_O74KEM?t=300) (Ascendant Nomad) | 5:00-8:11 |
