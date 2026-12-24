// The ledger of the graphics memory Destinillion's flight holds: the maps, the
// drawing buffers and the shapes, each under a name of its own. It counts what the
// page can know. The browser's own memory and the shader programs are not in it.

// How many bytes a texture takes with its chain of smaller copies, which adds a third.
export function textureBytes(width, height, bytesPerPixel) {
  return Math.round((width * height * bytesPerPixel * 4) / 3);
}

// Makes an empty ledger that should stay under `ceiling` bytes. Kinds are
// "textures", "buffers", "geometry" and "loading" (pictures that are open only while
// they are handed to the graphics card).
export function createLedger(ceiling) {
  const entries = new Map();
  let total = 0;
  let peak = 0;

  return {
    // Counts `bytes` under a kind and a name. The same name again replaces the
    // old number.
    set(kind, name, bytes) {
      const key = `${kind}:${name}`;
      const before = entries.get(key);
      if (before !== undefined) {
        total = total - before.bytes;
      }
      entries.set(key, { kind, bytes });
      total = total + bytes;
      peak = Math.max(peak, total);
    },
    // Takes a name off again.
    remove(kind, name) {
      const key = `${kind}:${name}`;
      const entry = entries.get(key);
      if (entry === undefined) {
        return;
      }
      total = total - entry.bytes;
      entries.delete(key);
    },
    // Whether `bytes` more would still be under the ceiling.
    hasRoomFor(bytes) {
      return total + bytes <= ceiling;
    },
    // The bytes of one kind.
    sumOf(kind) {
      let sum = 0;
      for (const entry of entries.values()) {
        if (entry.kind === kind) {
          sum = sum + entry.bytes;
        }
      }
      return sum;
    },
    total() {
      return total;
    },
    // The most that was ever held at one time.
    peak() {
      return peak;
    },
    ceiling() {
      return ceiling;
    },
    // Forgets everything, once it has all been freed.
    clear() {
      entries.clear();
      total = 0;
    },
  };
}
