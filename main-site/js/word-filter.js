// The rude words this site doesn't show, for player names (display-names.js)
// and chat (fishing/chat.js). The lists are the ones the GFTV sites share
// (gftv-linktree, api/_lib/name-filter.js), so keep them in step.

// Matched anywhere in a word. Long or unambiguous only, so an ordinary word
// does not trip it.
const ANYWHERE = [
  "fuck", "fck", "shit", "cunt", "bitch", "nigger", "nigga", "faggot", "asshole", "bastard",
  "wanker", "whore", "pussy", "penis", "vagina", "porn", "retard", "twat", "dildo", "blowjob",
  "motherf", "hitler", "cocksuck", "jerkoff", "wetback", "towelhead", "raghead",
  // Singlish, Hokkien and Malay.
  "lanjiao", "lanjio", "chibai", "cheebye", "cheebai", "pukimak", "kanina", "kannina", "nabeh",
  "knnbccb",
  // Chinese.
  "操你", "肏", "屄", "屌", "妈的", "他妈", "傻逼", "傻屄", "煞笔", "贱人", "婊子", "鸡巴", "狗日",
  "草泥马", "王八蛋", "日你", "干你", "你妈", "去死", "滚蛋", "强奸",
];

// Matched only as a whole word, since each is also part of harmless words:
// "assist", "cocktail", "grape", "Dickson", "therapist", "torpedo", "raccoon".
const WHOLE_WORD = new Set([
  "ass", "cock", "dick", "dicks", "rape", "raped", "rapes", "rapist", "fag", "fags", "slut", "sluts",
  "tits", "cum", "sex", "nazi", "nazis", "pedo", "chink", "chinks", "gook", "gooks", "coon", "coons",
  "dyke", "dykes", "kike", "kikes", "spic", "spics", "tranny", "retards", "negro", "negroes",
  "knn", "ccb", "cb", "puki", "kkb", "wtf", "stfu",
]);

// Ordinary words that hold one of the ANYWHERE words. Names are read without
// their spaces, so these are as long as they can be: a short piece would let
// a rude word through beside the wrong neighbour.
const HARMLESS = ["saltwater", "hotwater", "meltwater", "flatwater", "nightwatch", "wristwatch", "shitake", "matsushita", "retardant", "scunthorpe", "swanker"];
// The same in Chinese: "hello today", "happy birthday to you", "your mum", "his mum".
const HARMLESS_CHINESE = ["今日你", "明日你", "昨日你", "生日你", "节日你", "假日你", "平日你", "你妈妈", "他妈妈"];

const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", 9: "g" };
// Signs that stand in for letters. Chat only: names can't have them.
const LETTER_SIGNS = { "@": "a", $: "s", "!": "i" };

// Cyrillic and Greek letters that look like Latin ones.
const LOOK_ALIKES = {
  а: "a", в: "b", с: "c", е: "e", н: "h", і: "i", ј: "j", к: "k", м: "m", о: "o", р: "p", ѕ: "s", т: "t", у: "y", х: "x", ԁ: "d", ԛ: "q", ԝ: "w",
  α: "a", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
};

// What the first table has for a character, or the character itself.
function swapped(table, character) {
  if (Object.hasOwn(table, character)) {
    return table[character];
  }
  return character;
}

// Swaps look-alike digits for letters, so "sh1t" is read as "shit".
function unleet(text) {
  return text.replace(/[0-9]/g, (digit) => {
    return swapped(LEET, digit);
  });
}

// The text as somebody would read it: no accents, look-alikes as Latin letters.
function readable(text) {
  const bare = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return Array.from(bare).map((letter) => {
    return swapped(LOOK_ALIKES, letter);
  }).join("");
}

// The first ANYWHERE word in the text, or null. The text is readable already.
function findAnywhere(text) {
  let checked = text;
  for (const harmless of HARMLESS) {
    checked = checked.replaceAll(harmless, " ");
  }
  const found = ANYWHERE.find((word) => {
    return checked.includes(word);
  });
  if (found === undefined) {
    return null;
  }
  return found;
}

// Whether a name has a rude word in it. Spaces, underscores and hyphens are
// squashed out first, so "f u c k" is caught too.
export function hasRudeWord(name) {
  const lowerCaseName = readable(name);
  if (findAnywhere(unleet(lowerCaseName.replace(/[\s_-]+/g, ""))) !== null) {
    return true;
  }
  const words = lowerCaseName.split(/[\s_-]+/).map(unleet);
  return words.some((word) => {
    return WHOLE_WORD.has(word);
  });
}

// The ways one word of a message can be read: with digits and signs as they
// are and as letters, and with "fuuuck" as "fuck".
function readingsOf(word) {
  const lettersOnly = word.replace(/[@$!]/g, "");
  // A plain number is a number: 455 kg isn't a word.
  if (!/\p{L}/u.test(lettersOnly)) {
    return [];
  }
  const withSigns = Array.from(word).map((character) => {
    return swapped(LETTER_SIGNS, character);
  }).join("");
  const asLetters = [unleet(lettersOnly), unleet(withSigns)].filter((reading) => {
    // C8, T175 and fish17 are a letter or a word with a number, not a word
    // with digits for letters, unless that gives exactly a rude word.
    const isCode = word.length < 3 || /^\p{L}+\d{2,}$/u.test(word);
    return !isCode || ANYWHERE.includes(reading);
  });
  const readings = new Set();
  for (const reading of [lettersOnly, withSigns, ...asLetters]) {
    readings.add(reading);
    readings.add(reading.replace(/(.)\1{2,}/gu, "$1"));
    readings.add(reading.replace(/(.)\1{2,}/gu, "$1$1"));
  }
  return [...readings];
}

function isRudeWord(word) {
  // Snigger is a word and Poornima a name, but only from the start.
  const rest = word.replace(/^(?:snigger|poornima)/, "");
  const isRude = readingsOf(rest).some((reading) => {
    return WHOLE_WORD.has(reading) || findAnywhere(reading) !== null;
  });
  // "fuuck": every run of a letter as one letter.
  return isRude || findAnywhere(rest.replace(/(.)\1+/gu, "$1")) !== null;
}

// Whether pieces of a word, put back together, are a rude word ("sh.it") or
// start with one that the first piece alone doesn't have ("fu-cking"), so
// "his-hit" is left alone.
function isSplitRude(joined, firstPiece) {
  return readingsOf(joined).some((reading) => {
    return WHOLE_WORD.has(reading) || ANYWHERE.some((rude) => {
      return reading === rude || (reading.startsWith(rude) && firstPiece.length < rude.length);
    });
  });
}

// Finds the harmless phrases in a stretch of Chinese. Returns a function that
// says whether the characters from start up to end are inside one.
function harmlessChinese(plain, word) {
  const stretches = [];
  for (const phrase of HARMLESS_CHINESE) {
    for (let index = word.start; index + phrase.length <= word.end; index += 1) {
      if (plain.slice(index, index + phrase.length).join("") === phrase) {
        stretches.push({ start: index, end: index + phrase.length });
      }
    }
  }
  return function isInside(start, end) {
    return stretches.some((stretch) => {
      return stretch.start <= start && end <= stretch.end;
    });
  };
}

// Hides rude words in a message: the first letter stays and the rest become
// stars ("f***"). It also sees through "f u c k", "f.u.c.k", "sh1t" and "a$$".
export function censorText(text) {
  const characters = Array.from(text);
  // Each character as it is read. A bare accent reads as nothing.
  const plain = characters.map((character) => {
    const [first] = Array.from(readable(character));
    if (first === undefined) {
      return "";
    }
    return first;
  });

  // Stars out everything from start up to end but the first letter and spaces.
  function hide(start, end) {
    let hasFirst = false;
    for (let index = start; index < end; index += 1) {
      if (/\s/u.test(characters[index])) {
        continue;
      }
      if (hasFirst) {
        characters[index] = "*";
      }
      hasFirst = true;
    }
  }

  // The words, as { start, end, text }.
  const words = [];
  let open = null;
  for (let index = 0; index < characters.length; index += 1) {
    if (/[\p{L}\p{N}\p{M}@$!]/u.test(characters[index])) {
      if (open === null) {
        open = { start: index, end: index, text: "" };
        words.push(open);
      }
      open.end = index + 1;
      open.text = open.text + plain[index];
    } else {
      open = null;
    }
  }
  // An exclamation mark at the end is only that.
  for (const word of words) {
    while (word.end > word.start + 1 && characters[word.end - 1] === "!") {
      word.end -= 1;
      word.text = word.text.slice(0, -1);
    }
  }

  for (const word of words) {
    if (/\p{Script=Han}/u.test(word.text)) {
      // Chinese has no spaces, so only the rude part goes, not the sentence.
      const isHarmless = harmlessChinese(plain, word);
      for (const rude of ANYWHERE) {
        const length = Array.from(rude).length;
        for (let index = word.start; index + length <= word.end; index += 1) {
          if (plain.slice(index, index + length).join("") === rude && !isHarmless(index, index + length)) {
            hide(index, index + length);
          }
        }
      }
    } else if (isRudeWord(word.text)) {
      hide(word.start, word.end);
    }
  }

  // Letters spaced out one by one ("f u c k"), and words with a dot or a dash
  // in them ("sh.it"). A chain of either is read as one word.
  function hideChains(isLinked, isRude) {
    let chain = [];
    for (let index = 0; index <= words.length; index += 1) {
      const word = words[index];
      if (word !== undefined && (chain.length === 0 || isLinked(chain[chain.length - 1], word))) {
        chain.push(word);
        continue;
      }
      const joined = chain.map((piece) => {
        return piece.text;
      }).join("");
      if (chain.length > 1 && isRude(joined, chain[0].text)) {
        hide(chain[0].start, chain[chain.length - 1].end);
      }
      chain = [];
      if (word !== undefined) {
        chain.push(word);
      }
    }
  }
  function isLetter(word) {
    return word.end - word.start === 1;
  }
  hideChains((before, after) => {
    return isLetter(before) && isLetter(after);
  }, isRudeWord);
  hideChains((before, after) => {
    return after.start - before.end === 1 && /[.\-_'’*]/u.test(characters[before.end]);
  }, isSplitRude);
  return characters.join("");
}
