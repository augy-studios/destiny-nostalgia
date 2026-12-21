// Party wire format for fishing together later. These are only message
// builders and readers (no networking). The keys below become a contract once
// shipped: never rename them. Readers reject anything odd and return null.

import { fishById, pondById, rarityById } from "./fish-data.js";
import { isLargeWeight, WEIGHT } from "./rules.js";

export const PARTY_MESSAGE_KINDS = { catch: "fishing-catch", focus: "fishing-focus", pond: "fishing-pond" };

const MAXIMUM_NAME_LENGTH = 24;

// True for a plain object (not null, not an array).
function isPlainObject(data) {
  if (typeof data !== "object") {
    return false;
  }
  if (data === null) {
    return false;
  }
  return !Array.isArray(data);
}

// Builds the message that tells the party about a catch.
export function catchMessage(catchRecord, playerName) {
  return {
    kind: PARTY_MESSAGE_KINDS.catch,
    pond: catchRecord.pondId,
    fish: catchRecord.fishId,
    kilograms: catchRecord.weightKilograms,
    perfect: Boolean(catchRecord.isPerfect),
    name: String(playerName),
  };
}

// Reads a catch message. Returns null unless everything checks out: a known
// pond, a fish that lives in that pond, a weight from 1 to 25 on 0.1 steps, a
// true or false perfect flag and a name of at most 24 characters.
export function readCatchMessage(data) {
  if (!isPlainObject(data)) {
    return null;
  }
  if (data.kind !== PARTY_MESSAGE_KINDS.catch) {
    return null;
  }
  if (pondById(data.pond) === null) {
    return null;
  }
  const fish = fishById(data.fish);
  if (fish === null) {
    return null;
  }
  if (!fish.ponds.includes(data.pond)) {
    return null;
  }
  if (typeof data.kilograms !== "number") {
    return null;
  }
  if (!Number.isFinite(data.kilograms)) {
    return null;
  }
  if (data.kilograms < WEIGHT.minimumKilograms || data.kilograms > WEIGHT.maximumKilograms) {
    return null;
  }
  if (Math.abs(data.kilograms * 10 - Math.round(data.kilograms * 10)) > 0.000001) {
    return null;
  }
  if (typeof data.perfect !== "boolean") {
    return null;
  }
  if (typeof data.name !== "string") {
    return null;
  }
  const playerName = data.name.trim();
  if (playerName.length > MAXIMUM_NAME_LENGTH) {
    return null;
  }
  return {
    pondId: data.pond,
    fishId: fish.id,
    rarity: rarityById(fish.rarity).id,
    weightKilograms: data.kilograms,
    isLarge: isLargeWeight(data.kilograms),
    isPerfect: data.perfect,
    playerName,
  };
}

// Builds the message that shares the Focused Fishing meter value.
export function focusMessage(pondId, value) {
  return { kind: PARTY_MESSAGE_KINDS.focus, pond: pondId, value };
}

// Reads a meter message: a known pond and a value from 0 to 100.
export function readFocusMessage(data) {
  if (!isPlainObject(data)) {
    return null;
  }
  if (data.kind !== PARTY_MESSAGE_KINDS.focus) {
    return null;
  }
  if (pondById(data.pond) === null) {
    return null;
  }
  if (typeof data.value !== "number") {
    return null;
  }
  if (!Number.isFinite(data.value)) {
    return null;
  }
  if (data.value < 0 || data.value > 100) {
    return null;
  }
  return { pondId: data.pond, value: data.value };
}

// Builds the message that says which pond the party is fishing at.
export function pondMessage(pondId) {
  return { kind: PARTY_MESSAGE_KINDS.pond, pond: pondId };
}

// Reads a pond message: a known pond.
export function readPondMessage(data) {
  if (!isPlainObject(data)) {
    return null;
  }
  if (data.kind !== PARTY_MESSAGE_KINDS.pond) {
    return null;
  }
  if (pondById(data.pond) === null) {
    return null;
  }
  return { pondId: data.pond };
}
