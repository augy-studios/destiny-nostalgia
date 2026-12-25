// Tests for Explore that need no browser. Runs every function called
// test<Part>() of every file in scripts/explore-tests, in order of file name.
// Run: node scripts/test-explore.mjs            everything
//      node scripts/test-explore.mjs flight     only the files with that name
//      node scripts/test-explore.mjs --release  what still waits for the
//                                               release (pictures) must be there
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const folder = join(dirname(fileURLToPath(import.meta.url)), "explore-tests");
const wantedParts = process.argv.slice(2).filter((word) => {
  return !word.startsWith("--");
});
const isRelease = process.argv.includes("--release");
const failures = [];
const waiting = [];
let testCount = 0;

// Handed to every test: whether this is the check before a release, and
// waitFor(text) for something that only has to be there by then.
const context = {
  isRelease,
  waitFor(text) {
    if (isRelease) {
      throw new Error(text);
    }
    waiting.push(text);
  },
};

const files = readdirSync(folder).filter((file) => {
  const part = file.slice(0, -".mjs".length);
  return file.endsWith(".mjs") && (wantedParts.length === 0 || wantedParts.includes(part));
});
files.sort();
if (files.length === 0) {
  console.error("No tests with that name.");
  process.exit(1);
}

for (const file of files) {
  let tests = [];
  try {
    const module = await import(pathToFileURL(join(folder, file)).href);
    tests = Object.entries(module).filter(([name, value]) => {
      return name.startsWith("test") && typeof value === "function";
    });
    if (tests.length === 0) {
      throw new Error("it exports no function called test<Part>");
    }
  } catch (error) {
    failures.push({ name: file, error });
    console.log(`FAILED  ${file}`);
    continue;
  }
  for (const [name, test] of tests) {
    testCount += 1;
    const startedAt = performance.now();
    try {
      await test(context);
      console.log(`ok      ${name} (${Math.round(performance.now() - startedAt)} ms)`);
    } catch (error) {
      failures.push({ name, error });
      console.log(`FAILED  ${name}`);
    }
  }
}

for (const text of waiting) {
  console.log(`waiting ${text}`);
}
for (const { name, error } of failures) {
  console.error(`\n${name}:\n${error.stack}`);
}
console.log(`\n${testCount} tests in ${files.length} files, ${failures.length} failed.`);
if (failures.length > 0) {
  process.exitCode = 1;
}
