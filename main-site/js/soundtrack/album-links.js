// Where each soundtrack album is online, for the admin's Soundtrack page: the
// official pages on Spotify, YouTube Music, Apple Music and Amazon (which sells
// most of them as MP3s). By release slug (js/games/soundtrack-catalogue.js). null for a
// release that is on none of them. Checked on 22 December 2026.
//
// Curse of Osiris and Warmind are one album. The 2014 Destiny album and Music
// of the Spheres are both inside "The Music of Destiny, Volume 1". Season of
// Plunder is only a playlist by the official Destiny 2 channel. Hope for the
// Future is a single, so its Spotify link is the song.
export const ALBUM_LINKS = {
  "destiny": {
    spotify: "https://open.spotify.com/album/5ZJrV5uHaqQbQNdMIPhSct",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_mbAA7D5BS85jhxtczm6R8MlTNARKK8EHw",
    amazon: "https://www.amazon.com/dp/B0DTB4PN15",
  },
  "the-taken-king": {
    spotify: "https://open.spotify.com/album/3tTZQMWFhpj2tLEgFICy0c",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_mVEzGnNuuEdOmHpIm4LYa27BZqxXTHWWE",
    amazon: "https://www.amazon.com/dp/B0DTB5XDYL",
  },
  "rise-of-iron": {
    spotify: "https://open.spotify.com/album/4jgXIPSDzkzKiA2xFbZTls",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_lMKnttvbipqMhgOUbNRjvDtcq3s_9r2Wk",
    amazon: "https://www.amazon.com/dp/B0DTB69D2L",
  },
  "destiny-2": {
    spotify: "https://open.spotify.com/album/6EuwzfvfcEA1X8fODjFhhJ",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_mKT94SmG-Wrf0E3wRcSt11pyvv_zYKDX8",
    amazon: "https://www.amazon.com/dp/B0DTB65GRR",
  },
  "curse-of-osiris": {
    spotify: "https://open.spotify.com/album/5weQps4O6e2hIA6SgtMmnG",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_kQEvr9QUsAO-Uv8xiBfewRxpKgz1KeMBw",
    amazon: "https://www.amazon.com/dp/B0DTB6QX9S",
  },
  "warmind": {
    spotify: "https://open.spotify.com/album/5weQps4O6e2hIA6SgtMmnG",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_kQEvr9QUsAO-Uv8xiBfewRxpKgz1KeMBw",
    amazon: "https://www.amazon.com/dp/B0DTB6QX9S",
  },
  "forsaken": {
    spotify: "https://open.spotify.com/album/4CuBPBeJ8ncHwgQhIgvx2j",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_k54g77LkWAYmVik0b0mMhvqkE1D4Zq-9I",
    amazon: "https://www.amazon.com/dp/B0DTB4RY2S",
  },
  "forsaken-annual-pass": {
    spotify: "https://open.spotify.com/album/58ch3Og1PwTbt4ZydtPbs8",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_kCvuJHNED2OFnWUuJWVJXtNs5R8JgSG1s",
    amazon: "https://www.amazon.com/dp/B0DTB5SG2X",
  },
  "shadowkeep": {
    spotify: "https://open.spotify.com/album/0FbGxCO0SPbmkwymYEaGfT",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_kf9GDig26pI-9R_SsYfiR_wSlELxjLNXI",
    amazon: "https://www.amazon.com/dp/B0DTB5NR3C",
  },
  "beyond-light": {
    spotify: "https://open.spotify.com/album/5uceuos2MGwHNtFskwv2rs",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_mvh9X5XIpyFEzoRose9SMdpVslYJWH4Kw",
    amazon: "https://www.amazon.com/dp/B0DTB6F8L6",
  },
  "the-witch-queen": {
    spotify: "https://open.spotify.com/album/5rftRW6g9Pz83eDoVlMgo6",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_l8K3n9FFCi1-gCMTkRW1Z8J54N6gxDCZg",
    amazon: "https://www.amazon.com/dp/B09XWZKJCT",
  },
  "lightfall": {
    spotify: "https://open.spotify.com/album/5svVc89VHMOLU3aNs8SHq6",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_lIAFMojQzqxTL9K08Dk87ZyFVlD-8lU4U",
    amazon: "https://www.amazon.com/dp/B0BZ9ZP3BZ",
  },
  "the-final-shape": {
    spotify: "https://open.spotify.com/album/1lHs26d66cut3gZKjP7J4D",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_m6ek80c5D6mSEZPOKeYAgoDE_fIp-LHuE",
    amazon: "https://www.amazon.com/dp/B0D52FYBTM",
  },
  "the-edge-of-fate": {
    spotify: "https://open.spotify.com/album/5qIazprvofWXKEOcXn2we9",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_m0zlXtiYYYLyGeyHFb6PLQdu5wrVFeRpw",
    amazon: "https://www.amazon.com/dp/B0FHJ9HBQ2",
  },
  "legacy-of-the-past": {
    spotify: "https://open.spotify.com/album/6kMWBhJqwpyFlLjc67G0wc",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_lvp9jrlvQjaDHZmmFh3Kn8xyRJmqvgXP8",
    amazon: "https://www.amazon.com/dp/B0FR49BJCG",
  },
  "monument-of-triumph": {
    spotify: "https://open.spotify.com/album/57bZIpkLFJ09Mr1QsznLEF",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_nPvtbvXHNk6LGoBq3VQAaWnSzZ5xTqXqM",
    amazon: "https://www.amazon.com/dp/B0H4J51FH6",
  },
  "music-of-the-spheres": {
    spotify: "https://open.spotify.com/album/4MrRmdV2XSxbft8t3FX7Ss",
    youtubeMusic: "https://music.youtube.com/playlist?list=OLAK5uy_mbAA7D5BS85jhxtczm6R8MlTNARKK8EHw",
    amazon: "https://www.amazon.com/dp/B0DTB4PN15",
  },
  "hope-for-the-future": {
    spotify: "https://open.spotify.com/track/3TR9DtyZGUIiG9kr9oIk7T",
    appleMusic: "https://music.apple.com/us/album/hope-for-the-future-ep/1444878778",
  },
  "whisper-of-the-worm": null,
  "prophecy-dungeon": null,
  "season-of-plunder": { youtubeMusic: "https://music.youtube.com/playlist?list=PLw2gyMFmq40rPuZKmnEV1wdQFf9pGfhmC" },
};
