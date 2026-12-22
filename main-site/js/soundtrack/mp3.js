// Reads an MP3 file, for the admin's Soundtrack upload page
// (js/soundtrack/upload-view.js): the tags its ripper wrote (title, album,
// composers...), how long it plays, and where in the file every whole second
// starts, so the server can cut a clip without reading the whole track.
// Pure: bytes in, plain values out. No DOM, no fetch.
//
//   readMp3(bytes) -> { tags, durationMilliseconds, offsets }
//   throws an Mp3Error with words fit to show when it is not a usable MP3.
//
// `offsets[second]` is the byte offset of the frame that sounds at that whole
// second. Numbers and layouts below come from the MP3 and ID3 standards.

// The error thrown for a file that cannot be used.
export class Mp3Error extends Error {}

// Kilobits per second of a Layer III frame, by the frame header's bit rate
// number. 0 means "free format" and the last number is not allowed.
const BIT_RATES_VERSION_1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BIT_RATES_VERSION_2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
// Samples per second by the header's sample rate number.
const SAMPLE_RATES = {
  "1": [44100, 48000, 32000],
  "2": [22050, 24000, 16000],
  "2.5": [11025, 12000, 8000],
};
// How far to look for the next good frame after some damaged bytes.
const FURTHEST_RESYNC_BYTES = 256 * 1024;

// The text frames we read, by their name in ID3v2.2 and in ID3v2.3 / v2.4.
const TEXT_FRAMES = {
  TT2: "title", TIT2: "title",
  TAL: "album", TALB: "album",
  TP1: "artist", TPE1: "artist",
  TCM: "composer", TCOM: "composer",
  TRK: "track", TRCK: "track",
  TPA: "disc", TPOS: "disc",
  TYE: "year", TYER: "year", TDRC: "year", TDRL: "year",
};

// ---------------------------------------------------------------- tags

// Reads a 4 byte number that keeps 7 bits in each byte, as ID3 sizes do.
function readSevenBitNumber(bytes, position) {
  return bytes[position] * 0x200000 + bytes[position + 1] * 0x4000 + bytes[position + 2] * 0x80 + bytes[position + 3];
}

// Reads an ordinary number of `length` bytes, largest byte first.
function readNumber(bytes, position, length) {
  let value = 0;
  for (let index = 0; index < length; index += 1) {
    value = value * 256 + bytes[position + index];
  }
  return value;
}

// Reads `length` bytes as plain letters: "ID3", "TAG", "Xing".
function readLetters(bytes, position, length) {
  if (position + length > bytes.length) {
    return "";
  }
  return String.fromCharCode(...bytes.subarray(position, position + length));
}

// True when a readable ID3v2 tag header is at this position.
function isTagHeader(bytes, position) {
  if (position + 10 > bytes.length || readLetters(bytes, position, 3) !== "ID3") {
    return false;
  }
  for (let index = 6; index < 10; index += 1) {
    if (bytes[position + index] >= 0x80) {
      return false;
    }
  }
  return bytes[position + 3] !== 0xff && bytes[position + 4] !== 0xff;
}

// Undoes ID3's "unsynchronisation": a zero byte was put after every 0xFF.
function withoutUnsynchronisation(bytes) {
  const cleaned = new Uint8Array(bytes.length);
  let length = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    cleaned[length] = bytes[index];
    length += 1;
    if (bytes[index] === 0xff && bytes[index + 1] === 0) {
      index += 1;
    }
  }
  return cleaned.subarray(0, length);
}

// The text of a text frame. The first byte says how it is written. Several
// values, which a zero character keeps apart, are joined with " / ".
function readFrameText(content) {
  if (content.length < 2) {
    return "";
  }
  const encoding = content[0];
  let textBytes = content.subarray(1);
  let decoderName = "windows-1252";
  if (encoding === 1) {
    decoderName = "utf-16le";
    if (textBytes[0] === 0xfe && textBytes[1] === 0xff) {
      decoderName = "utf-16be";
    }
  } else if (encoding === 2) {
    decoderName = "utf-16be";
  } else if (encoding === 3) {
    decoderName = "utf-8";
  } else if (encoding !== 0) {
    textBytes = content; // no encoding byte at all: some old rippers
  }
  const text = new TextDecoder(decoderName).decode(textBytes);
  return text
    .split("\u0000")
    .map((part) => {
      return part.replace(/[\uFEFF\uFFFE]/g, "").trim();
    })
    .filter(Boolean)
    .join(" / ");
}

// True when a frame may start here: a name of capitals and digits, or the
// zeros that pad the end of a tag, or exactly the end.
function looksLikeFrameStart(bytes, position) {
  if (position === bytes.length) {
    return true;
  }
  if (position + 4 > bytes.length) {
    return false;
  }
  return bytes[position] === 0 || /^[A-Z][A-Z0-9]{3}$/.test(readLetters(bytes, position, 4));
}

// How many bytes an ID3v2.4 frame's content takes. It should be written with
// 7 bits a byte, but some versions of iTunes wrote an ordinary number, so when
// the two readings differ, the one that lands on another frame is right.
function sizeOfVersion4Frame(bytes, position) {
  const properSize = readSevenBitNumber(bytes, position);
  const ordinarySize = readNumber(bytes, position, 4);
  if (properSize === ordinarySize) {
    return properSize;
  }
  const contentStart = position + 6;
  if (looksLikeFrameStart(bytes, contentStart + properSize)) {
    return properSize;
  }
  if (looksLikeFrameStart(bytes, contentStart + ordinarySize)) {
    return ordinarySize;
  }
  return properSize;
}

// Reads one ID3v2 tag into `tags` (the first value found for a name stays).
// `body` is the tag without its 10 byte header.
function readTagFrames(body, majorVersion, flags, tags) {
  let bytes = body;
  if ((flags & 0x80) !== 0 && majorVersion < 4) {
    bytes = withoutUnsynchronisation(bytes);
  }
  let nameLength = 4;
  let headerLength = 10;
  if (majorVersion === 2) {
    nameLength = 3;
    headerLength = 6;
  }
  let position = 0;
  if ((flags & 0x40) !== 0 && majorVersion === 3) {
    position = readNumber(bytes, 0, 4) + 4;
  } else if ((flags & 0x40) !== 0 && majorVersion === 4) {
    position = readSevenBitNumber(bytes, 0);
  }

  while (position + headerLength < bytes.length) {
    const frameName = readLetters(bytes, position, nameLength);
    if (!/^[A-Z][A-Z0-9 ]+$/.test(frameName)) {
      return; // the padding after the last frame
    }
    let size = 0;
    if (majorVersion === 2) {
      size = readNumber(bytes, position + 3, 3);
    } else if (majorVersion === 3) {
      size = readNumber(bytes, position + 4, 4);
    } else {
      size = sizeOfVersion4Frame(bytes, position + 4);
    }
    const contentStart = position + headerLength;
    const contentEnd = contentStart + size;
    if (size <= 0 || contentEnd > bytes.length) {
      return;
    }
    const tagName = TEXT_FRAMES[frameName];
    if (tagName !== undefined && !tags[tagName]) {
      let content = bytes.subarray(contentStart, contentEnd);
      let isPacked = false;
      if (majorVersion === 3) {
        // Compressed or encrypted text: nobody does this, so it is skipped.
        isPacked = (bytes[position + 9] & 0xc0) !== 0;
      } else if (majorVersion === 4) {
        const formatFlags = bytes[position + 9];
        isPacked = (formatFlags & 0x0c) !== 0;
        if ((formatFlags & 0x01) !== 0) {
          content = content.subarray(4); // an extra length before the text
        }
        if ((formatFlags & 0x02) !== 0 || (flags & 0x80) !== 0) {
          content = withoutUnsynchronisation(content);
        }
      }
      if (!isPacked) {
        tags[tagName] = readFrameText(content);
      }
    }
    position = contentEnd;
  }
}

// Reads the old ID3v1 tag, the last 128 bytes of a file, for the names the
// newer tag did not give. It has room for only 30 letters, so a text that
// fills it was probably cut short and is left out. It has no composer.
function readOldTag(bytes, tags) {
  const start = bytes.length - 128;
  if (start < 0 || readLetters(bytes, start, 3) !== "TAG") {
    return;
  }
  const decoder = new TextDecoder("windows-1252");
  const readField = (name, position) => {
    const text = decoder.decode(bytes.subarray(start + position, start + position + 30)).split("\u0000")[0];
    if (!tags[name] && text.length < 30) {
      tags[name] = text.trim();
    }
  };
  readField("title", 3);
  readField("artist", 33);
  readField("album", 63);
  if (!tags.year) {
    tags.year = decoder.decode(bytes.subarray(start + 93, start + 97));
  }
  if (!tags.track && bytes[start + 125] === 0 && bytes[start + 126] !== 0) {
    tags.track = String(bytes[start + 126]);
  }
}

// "07/34" -> 7. null when there is no number.
function firstNumber(text) {
  const found = /^\s*(\d{1,4})/.exec(text);
  if (found === null || Number(found[1]) === 0) {
    return null;
  }
  return Number(found[1]);
}

// Reads every tag of the file. Returns { tags, audioStart, audioEnd }: the
// tags as { title, album, artist, composer, track, disc, year } (texts, ""
// when missing; track, disc and year are numbers or null) and where the sound may be.
export function readTags(bytes) {
  const texts = { title: "", album: "", artist: "", composer: "", track: "", disc: "", year: "" };
  let position = 0;
  while (isTagHeader(bytes, position)) {
    const majorVersion = bytes[position + 3];
    const flags = bytes[position + 5];
    const size = readSevenBitNumber(bytes, position + 6);
    const bodyStart = position + 10;
    if (majorVersion >= 2 && majorVersion <= 4) {
      readTagFrames(bytes.subarray(bodyStart, Math.min(bytes.length, bodyStart + size)), majorVersion, flags, texts);
    }
    position = bodyStart + size;
    if (majorVersion === 4 && (flags & 0x10) !== 0) {
      position += 10; // a copy of the header at the end of the tag
    }
  }
  readOldTag(bytes, texts);
  let audioEnd = bytes.length;
  if (readLetters(bytes, Math.max(0, bytes.length - 128), 3) === "TAG") {
    audioEnd = bytes.length - 128;
  }
  const tags = {
    title: texts.title,
    album: texts.album,
    artist: texts.artist,
    composer: texts.composer,
    track: firstNumber(texts.track),
    disc: firstNumber(texts.disc),
    year: firstNumber(texts.year), // "2020" or a whole date, "2020-11-10"
  };
  return { tags, audioStart: Math.min(position, bytes.length), audioEnd };
}

// ---------------------------------------------------------------- frames

// Reads the 4 byte header of a Layer III frame. Returns null when there is no
// such header here, or { size, sampleRate, samples, version, isMono, hasCheck }.
function readFrameHeader(bytes, position) {
  if (position + 4 > bytes.length || bytes[position] !== 0xff || (bytes[position + 1] & 0xe0) !== 0xe0) {
    return null;
  }
  const version = ["2.5", null, "2", "1"][(bytes[position + 1] >> 3) & 3];
  const isLayerThree = ((bytes[position + 1] >> 1) & 3) === 1;
  const bitRateNumber = bytes[position + 2] >> 4;
  const sampleRateNumber = (bytes[position + 2] >> 2) & 3;
  if (version === null || !isLayerThree || bitRateNumber === 0 || bitRateNumber === 15 || sampleRateNumber === 3) {
    return null;
  }
  const paddingBytes = (bytes[position + 2] >> 1) & 1;
  const sampleRate = SAMPLE_RATES[version][sampleRateNumber];
  let bitRate = BIT_RATES_VERSION_2[bitRateNumber];
  let samples = 576;
  if (version === "1") {
    bitRate = BIT_RATES_VERSION_1[bitRateNumber];
    samples = 1152;
  }
  return {
    size: Math.floor((samples * 125 * bitRate) / sampleRate) + paddingBytes,
    sampleRate,
    samples,
    version,
    isMono: bytes[position + 3] >> 6 === 3,
    hasCheck: (bytes[position + 1] & 1) === 0,
  };
}

// True for the silent first frame many encoders write, which only holds notes
// about the file ("Xing", "Info" or "VBRI") and is not part of the music.
function isNotesFrame(bytes, position, header) {
  if (readLetters(bytes, position + 36, 4) === "VBRI") {
    return true;
  }
  let sideInformationLength = 32;
  if (header.version === "1" && header.isMono) {
    sideInformationLength = 17;
  } else if (header.version !== "1" && header.isMono) {
    sideInformationLength = 9;
  } else if (header.version !== "1") {
    sideInformationLength = 17;
  }
  let checkLength = 0;
  if (header.hasCheck) {
    checkLength = 2;
  }
  // A few encoders forget about the check when they place the notes.
  const places = [position + 4 + sideInformationLength + checkLength, position + 4 + sideInformationLength];
  return places.some((place) => {
    const letters = readLetters(bytes, place, 4);
    return letters === "Xing" || letters === "Info";
  });
}

// Finds the next place, from `position` on, where a frame starts and another
// frame of the same kind follows it (or the sound ends). -1 when there is none.
function findFrame(bytes, position, audioEnd, firstHeader) {
  const furthest = Math.min(audioEnd - 4, position + FURTHEST_RESYNC_BYTES);
  for (let place = position; place <= furthest; place += 1) {
    const header = readFrameHeader(bytes, place);
    if (header === null) {
      continue;
    }
    if (firstHeader !== null && (header.sampleRate !== firstHeader.sampleRate || header.version !== firstHeader.version)) {
      continue;
    }
    let following = place + header.size;
    let isConfirmed = true;
    // The very first frame needs three good followers, a later one needs one:
    // cover art and other data can hold bytes that look like a frame.
    let followersNeeded = 1;
    if (firstHeader === null) {
      followersNeeded = 3;
    }
    while (followersNeeded > 0 && isConfirmed && following < audioEnd - 4) {
      const next = readFrameHeader(bytes, following);
      if (next === null || next.sampleRate !== header.sampleRate || next.version !== header.version) {
        isConfirmed = false;
      } else {
        following += next.size;
        followersNeeded -= 1;
      }
    }
    if (isConfirmed) {
      return place;
    }
  }
  return -1;
}

// Walks over every frame between audioStart and audioEnd. Returns
// { durationMilliseconds, offsets, sampleRate, frameCount }.
export function walkFrames(bytes, audioStart, audioEnd) {
  let position = findFrame(bytes, audioStart, audioEnd, null);
  if (position === -1) {
    throw new Mp3Error("This doesn't look like an MP3.");
  }
  const firstHeader = readFrameHeader(bytes, position);
  if (isNotesFrame(bytes, position, firstHeader)) {
    position += firstHeader.size;
  }
  const offsets = [];
  let frameCount = 0;
  while (position + 4 <= audioEnd) {
    const header = readFrameHeader(bytes, position);
    if (header === null || header.sampleRate !== firstHeader.sampleRate || header.version !== firstHeader.version) {
      const nextPosition = findFrame(bytes, position, audioEnd, firstHeader);
      if (nextPosition === -1) {
        break;
      }
      position = nextPosition;
      continue;
    }
    if (position + header.size > audioEnd) {
      break; // the last frame is cut off, so it would not play
    }
    // This frame plays the samples from frameCount * samples on. Whole second
    // number offsets.length starts inside it when its first sample is before
    // the frame's end.
    const firstSampleAfter = (frameCount + 1) * header.samples;
    if (offsets.length * header.sampleRate < firstSampleAfter) {
      offsets.push(position);
    }
    frameCount += 1;
    position += header.size;
  }
  if (frameCount === 0) {
    throw new Mp3Error("There's no sound in this file.");
  }
  return {
    durationMilliseconds: Math.round((frameCount * firstHeader.samples * 1000) / firstHeader.sampleRate),
    offsets,
    sampleRate: firstHeader.sampleRate,
    frameCount,
  };
}

// Everything the upload page needs to know about a file, from its bytes.
export function readMp3(bytes) {
  const { tags, audioStart, audioEnd } = readTags(bytes);
  const { durationMilliseconds, offsets } = walkFrames(bytes, audioStart, audioEnd);
  return { tags, durationMilliseconds, offsets };
}

// ---------------------------------------------------------------- loudness

// The loudness of each whole second, in whole dB below the loudest sound a
// file can hold (0 is as loud as it gets, -100 is silence).
//   channels    arrays of samples from -1 to 1, one for each channel
//   sampleRate  how many samples make one second
//   count       how many seconds to give (the length of `offsets`)
export function loudnessLevels(channels, sampleRate, count) {
  const levels = [];
  for (let second = 0; second < count; second += 1) {
    const start = second * sampleRate;
    const end = Math.min(start + sampleRate, channels[0].length);
    let sum = 0;
    for (let index = start; index < end; index += 1) {
      let mixed = 0;
      for (const channel of channels) {
        mixed += channel[index];
      }
      mixed = mixed / channels.length;
      sum += mixed * mixed;
    }
    let level = -100;
    if (end > start && sum > 0) {
      level = Math.round(10 * Math.log10(sum / (end - start)));
    }
    levels.push(Math.max(-100, Math.min(0, level)));
  }
  return levels;
}
