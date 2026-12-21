// Tests for hiding where pictures are kept (docs/hide-images-spec.md):
// picture tokens, the /api/image route, question uploads and replies, and
// the info base, start, context and replay replies. Run:
//
//   node scripts/test-images.mjs
//
// The first part runs inside this process with fetch replaced by a small
// fake of Supabase (PostgREST and storage) and of bungie.net, so it needs
// nothing running. The second part runs only when IMAGE_TEST_SERVER is set to
// the address of a running harness app server (the one that serves the real
// api/ handlers over a Postgres copy of the data), for example
//
//   IMAGE_TEST_SERVER=http://127.0.0.1:4720 IMAGE_TEST_SQL=1 node scripts/test-images.mjs
//
// and checks real replies (no picture address anywhere in them, and the
// start / context / replay round trip).

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.SUPABASE_URL = "http://supabase.test";
process.env.SUPABASE_SERVICE_KEY = "test-service-key-not-real-0123456789abcdef";
delete process.env.IMAGE_TOKEN_KEY;

const tokenModule = await import("../main-site/api/_lib/picture-token.js");
const { pictureToken, readPictureToken, uploadHandle, readUploadHandle, imageVersion, tokenizeBungieReference } = tokenModule;
const { hashToken } = await import("../main-site/api/_lib/auth.js");
const imageRoute = (await import("../main-site/api/image.js")).default;
const uploadRoute = (await import("../main-site/api/questions/upload.js")).default;
const mineRoute = (await import("../main-site/api/questions/mine.js")).default;
const publicRoute = (await import("../main-site/api/questions/index.js")).default;
const adminRoute = (await import("../main-site/api/admin/questions.js")).default;

let checkCount = 0;

// Runs one named check and stops the whole run on the first failure.
async function check(name, run) {
  try {
    await run();
  } catch (error) {
    console.error(`FAILED: ${name}`);
    throw error;
  }
  checkCount += 1;
}

// ---------------------------------------------------------------------------
// A fake Supabase (rows and storage) and a fake bungie.net
// ---------------------------------------------------------------------------

const PNG_BYTES = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.from("fake png body, long enough")]);
const WEBP_BYTES = Buffer.concat([Buffer.from("RIFF"), Buffer.from([1, 2, 3, 4]), Buffer.from("WEBP"), Buffer.from("fake webp body")]);

const ownerId = randomUUID();
const otherId = randomUUID();
const adminId = randomUUID();
const waitingId = randomUUID();
const users = {
  "owner-session-token-0123456789": { id: ownerId, username: "owner", display_name: "Owner", is_approved: true, is_admin: false },
  "other-session-token-0123456789": { id: otherId, username: "other", display_name: "Other", is_approved: true, is_admin: false },
  "admin-session-token-0123456789": { id: adminId, username: "admin", display_name: "Admin", is_approved: true, is_admin: true },
  "waiting-session-token-012345678": { id: waitingId, username: "waiting", display_name: "Waiting", is_approved: false, is_admin: false },
};
const usersByHash = new Map();
for (const token of Object.keys(users)) {
  usersByHash.set(hashToken(token), users[token]);
}

const database = { questions: [], storage: new Map(), storageCalls: [], outsideCalls: [] };
let upstreamPlan = null;

// Makes a question row owned by `ownerUserId` with a stored picture.
function addQuestion(ownerUserId, status, path, bytes) {
  const row = {
    id: randomUUID(),
    status,
    category: "weapon",
    games: ["d2"],
    prompt: "Which rocket launcher has Wolfpack Rounds?",
    image_path: path,
    image_credit: null,
    choices: ["Gjallarhorn", "Two-Tailed Fox"],
    answer: 0,
    explanation: null,
    infobase_ref: null,
    requires: null,
    review_note: null,
    created_by: ownerUserId,
  };
  if (path !== null && bytes !== null) {
    database.storage.set(path, bytes);
  }
  database.questions.push(row);
  return row;
}

// The rows of the fake questions table that a PostgREST query string picks.
function pickQuestions(params) {
  return database.questions.filter((row) => {
    const idFilter = params.get("id");
    if (idFilter !== null && idFilter !== `eq.${row.id}`) {
      return false;
    }
    const createdByFilter = params.get("created_by");
    if (createdByFilter !== null && createdByFilter !== `eq.${row.created_by}`) {
      return false;
    }
    const statusFilter = params.get("status");
    if (statusFilter !== null && statusFilter !== `eq.${row.status}`) {
      return false;
    }
    if (params.get("image_path") === "not.is.null" && row.image_path === null) {
      return false;
    }
    const pathFilter = params.get("image_path");
    if (pathFilter !== null && pathFilter.startsWith("eq.") && pathFilter !== `eq.${row.image_path}`) {
      return false;
    }
    const orFilter = params.get("or");
    if (orFilter !== null) {
      const allowed = [`status.eq.${row.status}`, `created_by.eq.${row.created_by}`];
      const wanted = orFilter.replace(/^\(/, "").replace(/\)$/, "").split(",");
      if (!wanted.some((condition) => { return allowed.includes(condition); })) {
        return false;
      }
    }
    return true;
  });
}

// A fetch Response made from plain pieces.
function makeResponse(status, body, headers) {
  let responseBody = body;
  if (typeof body === "object" && !Buffer.isBuffer(body) && body !== null) {
    responseBody = JSON.stringify(body);
  }
  return new Response(responseBody, { status, headers });
}

// The fake of everything the code reaches over the network. The real fetch
// is kept for the server part.
globalThis.nativeFetch = globalThis.fetch;
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(String(input));
  if (url.host === "supabase.test") {
    return fakeSupabase(url, options);
  }
  database.outsideCalls.push({ address: url.href, options });
  if (upstreamPlan === null) {
    throw new Error(`unexpected request to ${url.href}`);
  }
  return upstreamPlan(url, options);
};

// The fake PostgREST and storage.
async function fakeSupabase(url, options) {
  let method = "GET";
  if (options.method) {
    method = options.method;
  }
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    return makeResponse(200, "true", { "content-type": "application/json" });
  }
  if (url.pathname === "/rest/v1/destinycorridors_sessions") {
    const hash = String(url.searchParams.get("token_hash")).replace(/^eq\./, "");
    const user = usersByHash.get(hash);
    if (!user) {
      return makeResponse(200, [], { "content-type": "application/json" });
    }
    return makeResponse(200, [{ user }], { "content-type": "application/json" });
  }
  if (url.pathname === "/rest/v1/destinycorridors_questions") {
    if (method === "GET") {
      const rows = pickQuestions(url.searchParams).map((row) => {
        return { ...row, author: { username: "someone", display_name: "Someone" } };
      });
      return makeResponse(200, rows, { "content-type": "application/json" });
    }
    if (method === "POST") {
      const row = { id: randomUUID(), ...JSON.parse(options.body) };
      database.questions.push(row);
      return makeResponse(201, [row], { "content-type": "application/json" });
    }
    if (method === "PATCH") {
      const rows = pickQuestions(url.searchParams);
      Object.assign(rows[0], JSON.parse(options.body));
      return makeResponse(200, [rows[0]], { "content-type": "application/json" });
    }
    if (method === "DELETE") {
      const rows = pickQuestions(url.searchParams);
      database.questions = database.questions.filter((row) => { return !rows.includes(row); });
      return makeResponse(200, "[]", { "content-type": "application/json" });
    }
  }
  if (url.pathname.startsWith("/storage/v1/object/destinycorridors-questions")) {
    database.storageCalls.push({ method, path: url.pathname, headers: options.headers });
    const storagePath = url.pathname.replace("/storage/v1/object/destinycorridors-questions/", "");
    if (method === "GET") {
      if (!database.storage.has(storagePath)) {
        return makeResponse(404, { error: "not_found" }, { "content-type": "application/json" });
      }
      return new Response(database.storage.get(storagePath), { status: 200, headers: { "content-type": "application/octet-stream" } });
    }
    if (method === "POST") {
      assert.equal(options.headers["x-upsert"], "false");
      assert.ok(options.headers.Authorization.startsWith("Bearer "));
      database.storage.set(storagePath, Buffer.from(options.body));
      return makeResponse(200, { Key: storagePath }, { "content-type": "application/json" });
    }
    if (method === "DELETE") {
      const prefixes = JSON.parse(options.body).prefixes;
      for (const prefix of prefixes) {
        database.storage.delete(prefix);
      }
      return makeResponse(200, [], { "content-type": "application/json" });
    }
  }
  throw new Error(`unexpected supabase request ${method} ${url.href}`);
}

// A request and a response shaped like Vercel's, for calling a handler.
function callRoute(handler, { method = "GET", query = {}, headers = {}, body } = {}) {
  const lowerHeaders = {};
  for (const name of Object.keys(headers)) {
    lowerHeaders[name.toLowerCase()] = headers[name];
  }
  const request = { method, query, headers: lowerHeaders, body, socket: { remoteAddress: "198.51.100.9" } };
  const sent = { status: 200, headers: {}, body: null, headersSent: false };
  const response = {
    get headersSent() {
      return sent.headersSent;
    },
    setHeader(name, value) {
      sent.headers[name.toLowerCase()] = String(value);
    },
    status(code) {
      sent.status = code;
      return response;
    },
    json(value) {
      sent.body = value;
      sent.headersSent = true;
      return response;
    },
    send(value) {
      sent.body = value;
      sent.headersSent = true;
      return response;
    },
    end() {
      sent.headersSent = true;
      return response;
    },
  };
  return handler(request, response).then(() => { return sent; });
}

// ---------------------------------------------------------------------------
// Picture tokens
// ---------------------------------------------------------------------------

await check("tokens: the same picture always gets the same token, and it reads back", async () => {
  const warnings = [];
  const realWarn = console.warn;
  console.warn = (message) => { warnings.push(message); };
  const path = "/common/destiny2_content/screenshots/1648948519.jpg";
  const token = pictureToken(path);
  console.warn = realWarn;
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /IMAGE_TOKEN_KEY is not set/);
  assert.match(token, /^~[A-Za-z0-9_-]{40,400}$/);
  assert.ok(!token.includes("bungie"));
  assert.equal(pictureToken(path), token);
  assert.deepEqual(readPictureToken(token), { host: "www.bungie.net", path });
  const icon = "/common/destiny2_content/icons/a1b2c3d4e5f60718293a4b5c6d7e8f90.jpg";
  assert.notEqual(pictureToken(icon), token);
  assert.deepEqual(readPictureToken(pictureToken(icon)), { host: "www.bungie.net", path: icon });
  const art = "/img/destiny_content/pgcr/raid_splinter.jpg";
  assert.deepEqual(readPictureToken(pictureToken(art)), { host: "www.bungie.net", path: art });
  const plain = "/img/misc/other-thing.png";
  assert.deepEqual(readPictureToken(pictureToken(plain)), { host: "www.bungie.net", path: plain });
  const wiki = pictureToken("/images/a/ab/Rasputin.png", "destiny.wiki.gallery");
  assert.deepEqual(readPictureToken(wiki), { host: "destiny.wiki.gallery", path: "/images/a/ab/Rasputin.png" });
  const pedia = pictureToken("/images/x/y/Cayde.jpg", "www.destinypedia.com");
  assert.deepEqual(readPictureToken(pedia), { host: "www.destinypedia.com", path: "/images/x/y/Cayde.jpg" });
});

await check("tokens: nothing but the three hosts and safe paths can be made or read", async () => {
  assert.equal(pictureToken("/common/x.jpg", "evil.example"), null);
  assert.equal(pictureToken("/common/x.jpg", "www.bungie.net.evil.example"), null);
  assert.equal(pictureToken("/images/a.png", "localhost"), null);
  assert.equal(pictureToken("/common/../secret.jpg"), null);
  assert.equal(pictureToken("/common/%2e%2e/Platform/User/x"), null);
  assert.equal(pictureToken("/images/%2E%2e/index.php", "destiny.wiki.gallery"), null);
  assert.equal(pictureToken("/images/./a.png", "destiny.wiki.gallery"), null);
  assert.equal(pictureToken("/common//a.jpg"), null);
  assert.equal(pictureToken("/common/a\\b.jpg"), null);
  assert.equal(pictureToken(`/common/${"a".repeat(260)}.jpg`), null);
  assert.ok(pictureToken(`/${"a".repeat(240)}.jpg`).length <= 401);
  assert.equal(pictureToken("common/no-slash.jpg"), null);
  assert.equal(pictureToken("https://www.bungie.net/common/a.jpg"), null);
  assert.equal(pictureToken("/a b.jpg"), null);
  assert.equal(pictureToken("/a?x=1"), null);
  assert.equal(pictureToken(""), null);
  assert.equal(pictureToken(null), null);
  assert.equal(pictureToken("/not-images/a.png", "destiny.wiki.gallery"), null);
  assert.equal(pictureToken("/images/a.png", "destiny.wiki.gallery") === null, false);
  for (const text of [undefined, null, 5, "", "~", "~short", "plain-text", "/common/a.jpg", `~${"A".repeat(60)}`, `~${"!".repeat(60)}`]) {
    assert.equal(readPictureToken(text), null);
  }
});

await check("tokens: a changed token, an upload handle and a token of another key are refused", async () => {
  const token = pictureToken("/common/destiny2_content/screenshots/1648948519.jpg");
  for (let position = 1; position < token.length; position += 7) {
    let replacement = "A";
    if (token[position] === "A") {
      replacement = "B";
    }
    const tampered = token.slice(0, position) + replacement + token.slice(position + 1);
    assert.equal(readPictureToken(tampered), null, `position ${position}`);
  }
  assert.equal(readPictureToken(token.slice(0, -2)), null);
  assert.equal(readPictureToken(`${token}A`), null);

  const handle = uploadHandle(`${randomUUID()}/${randomUUID()}.png`);
  assert.equal(readPictureToken(handle), null);
  assert.equal(readUploadHandle(token), null);
  assert.match(readUploadHandle(handle), /\.png$/);
  assert.equal(readUploadHandle("~nonsense"), null);
  assert.throws(() => { return uploadHandle("../../etc/passwd x"); });

  process.env.IMAGE_TOKEN_KEY = "a-different-key-of-more-than-32-characters";
  const otherToken = pictureToken("/common/destiny2_content/screenshots/1648948519.jpg");
  assert.notEqual(otherToken, token);
  assert.equal(readPictureToken(token), null);
  assert.equal(readUploadHandle(handle), null);
  assert.deepEqual(readPictureToken(otherToken).path, "/common/destiny2_content/screenshots/1648948519.jpg");
  process.env.IMAGE_TOKEN_KEY = "short";
  assert.throws(() => { return pictureToken("/common/a.jpg"); }, /at least 32/);
  delete process.env.IMAGE_TOKEN_KEY;
  assert.equal(pictureToken("/common/destiny2_content/screenshots/1648948519.jpg"), token);
});

await check("tokens: curated bungie references and image versions", async () => {
  const bungie = {
    d1: { def: "DestinyInventoryItemDefinition", hash: 5, icon: "/common/destiny_content/icons/aa.jpg", image: "/not a path" },
    d2: { def: "DestinyInventoryItemDefinition", hash: 6, image: "/common/destiny2_content/screenshots/7.jpg" },
  };
  const tokenized = tokenizeBungieReference(bungie);
  assert.equal(bungie.d1.icon, "/common/destiny_content/icons/aa.jpg");
  assert.equal(tokenized.d1.image, null);
  assert.equal(tokenized.d1.hash, 5);
  assert.deepEqual(readPictureToken(tokenized.d1.icon).path, "/common/destiny_content/icons/aa.jpg");
  assert.equal(tokenized.d2.icon, undefined);
  assert.equal(JSON.stringify(tokenized).includes("/common/"), false);
  assert.deepEqual(tokenizeBungieReference({}), {});
  assert.equal(tokenizeBungieReference(null), null);

  const versionOne = imageVersion("a/b.png");
  assert.match(versionOne, /^[0-9a-f]{12}$/);
  assert.equal(imageVersion("a/b.png"), versionOne);
  assert.notEqual(imageVersion("a/c.png"), versionOne);
  assert.equal(imageVersion(null), null);
});

await check("tokens: contextForBrowser and contextFromBrowser use the game's own hook", async () => {
  const { contextForBrowser, contextFromBrowser } = tokenModule;
  const pictureGame = {
    mapPictures(context, convert) {
      return { ...context, pictures: context.pictures.map(convert) };
    },
  };
  const context = { pictures: ["/common/destiny2_content/screenshots/1.jpg", "/common/destiny2_content/screenshots/2.jpg"] };
  const forBrowser = contextForBrowser(pictureGame, context);
  assert.equal(context.pictures[0], "/common/destiny2_content/screenshots/1.jpg");
  assert.ok(forBrowser.pictures.every((text) => { return text.startsWith("~"); }));
  assert.deepEqual(contextForBrowser(pictureGame, forBrowser), forBrowser);
  assert.deepEqual(contextFromBrowser(pictureGame, forBrowser), context);
  assert.deepEqual(contextFromBrowser(pictureGame, context), context);
  const plainGame = {};
  assert.equal(contextForBrowser(plainGame, context), context);
  assert.equal(contextFromBrowser(plainGame, context), context);
  const handle = uploadHandle(`${randomUUID()}/${randomUUID()}.png`);
  assert.throws(() => { return contextFromBrowser(pictureGame, { pictures: [handle] }); }, (error) => { return error.status === 400 && error.code === "bad_replay"; });
  assert.throws(() => { return contextFromBrowser(pictureGame, { pictures: ["~AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"] }); }, (error) => { return error.status === 400; });
});

// ---------------------------------------------------------------------------
// GET /api/image?id= (uploaded question pictures)
// ---------------------------------------------------------------------------

const approved = addQuestion(ownerId, "approved", `${ownerId}/${randomUUID()}.webp`, WEBP_BYTES);
const pending = addQuestion(ownerId, "pending", `${ownerId}/${randomUUID()}.png`, PNG_BYTES);
const lost = addQuestion(ownerId, "approved", `${ownerId}/${randomUUID()}.png`, null);
const noPicture = addQuestion(ownerId, "approved", null, null);

// A header set for a signed-in session token.
function signedIn(token) {
  return { Authorization: `Bearer ${token}` };
}

await check("image route: methods and query shape", async () => {
  for (const method of ["POST", "PUT", "DELETE", "HEAD", "PATCH"]) {
    const sent = await callRoute(imageRoute, { method, query: { id: approved.id } });
    assert.equal(sent.status, 405, method);
    assert.equal(sent.headers.allow, "GET");
  }
  assert.equal((await callRoute(imageRoute, { query: {} })).status, 400);
  assert.equal((await callRoute(imageRoute, { query: { id: approved.id, token: "~x" } })).status, 400);
  assert.equal((await callRoute(imageRoute, { query: { id: "" } })).status, 400);
});

await check("image route: an approved picture goes to anyone, with the right headers", async () => {
  database.storageCalls.length = 0;
  const sent = await callRoute(imageRoute, { query: { id: approved.id, v: "whatever" } });
  assert.equal(sent.status, 200);
  assert.equal(sent.headers["content-type"], "image/webp");
  assert.equal(sent.headers["content-length"], String(WEBP_BYTES.length));
  assert.equal(sent.headers["cache-control"], "private, max-age=86400");
  assert.equal(sent.headers.vary, "Authorization");
  assert.equal(sent.headers["x-content-type-options"], "nosniff");
  assert.deepEqual(Buffer.from(sent.body), WEBP_BYTES);
  assert.equal(database.storageCalls[0].method, "GET");
  assert.ok(database.storageCalls[0].headers.Authorization.startsWith("Bearer "));
  const signedInSent = await callRoute(imageRoute, { query: { id: approved.id }, headers: signedIn("other-session-token-0123456789") });
  assert.equal(signedInSent.status, 200);
});

await check("image route: an unapproved picture goes only to its owner and admins", async () => {
  const anonymous = await callRoute(imageRoute, { query: { id: pending.id } });
  assert.equal(anonymous.status, 404);
  const stranger = await callRoute(imageRoute, { query: { id: pending.id }, headers: signedIn("other-session-token-0123456789") });
  assert.equal(stranger.status, 404);
  const waiting = await callRoute(imageRoute, { query: { id: pending.id }, headers: signedIn("waiting-session-token-012345678") });
  assert.equal(waiting.status, 404);
  const owner = await callRoute(imageRoute, { query: { id: pending.id }, headers: signedIn("owner-session-token-0123456789") });
  assert.equal(owner.status, 200);
  assert.equal(owner.headers["content-type"], "image/png");
  assert.deepEqual(Buffer.from(owner.body), PNG_BYTES);
  const admin = await callRoute(imageRoute, { query: { id: pending.id }, headers: signedIn("admin-session-token-0123456789") });
  assert.equal(admin.status, 200);
  assert.equal(admin.headers["cache-control"], "private, max-age=86400");
  // The reply for "not yours" and "missing" is the same.
  const missing = await callRoute(imageRoute, { query: { id: randomUUID() } });
  assert.deepEqual(missing.body, anonymous.body);
  assert.equal(missing.status, anonymous.status);
});

await check("image route: sessions come from the header only, and a bad one is 401", async () => {
  const badToken = await callRoute(imageRoute, { query: { id: approved.id }, headers: signedIn("not-a-real-session-token-000000") });
  assert.equal(badToken.status, 401);
  const garbage = await callRoute(imageRoute, { query: { id: approved.id }, headers: { Authorization: "Bearer !" } });
  assert.equal(garbage.status, 401);
  const noScheme = await callRoute(imageRoute, { query: { id: approved.id }, headers: { Authorization: "nonsense" } });
  assert.equal(noScheme.status, 401);
  // A session token in the query string is never read.
  const inQuery = await callRoute(imageRoute, { query: { id: pending.id, token_session: "owner-session-token-0123456789", access_token: "owner-session-token-0123456789", authorization: "owner-session-token-0123456789" } });
  assert.equal(inQuery.status, 404);
});

await check("image route: bad ids, no picture and a lost file are all 404", async () => {
  for (const id of ["nope", "../../etc", "1", `${approved.id}x`, "00000000-0000-0000-0000-000000000000"]) {
    assert.equal((await callRoute(imageRoute, { query: { id } })).status, 404, id);
  }
  assert.equal((await callRoute(imageRoute, { query: { id: noPicture.id } })).status, 404);
  assert.equal((await callRoute(imageRoute, { query: { id: lost.id } })).status, 404);
});

// ---------------------------------------------------------------------------
// GET /api/image?token= (Bungie and wiki pictures)
// ---------------------------------------------------------------------------

const JPEG_BYTES = Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.from("fake jpeg body")]);

await check("image route: a token is fetched server side from its host and cached for a year", async () => {
  database.outsideCalls.length = 0;
  upstreamPlan = async () => {
    return new Response(JPEG_BYTES, { status: 200, headers: { "content-type": "image/jpeg" } });
  };
  const path = "/common/destiny2_content/screenshots/1648948519.jpg";
  const sent = await callRoute(imageRoute, { query: { token: pictureToken(path) } });
  assert.equal(sent.status, 200);
  assert.equal(sent.headers["content-type"], "image/jpeg");
  assert.equal(sent.headers["content-length"], String(JPEG_BYTES.length));
  assert.equal(sent.headers["cache-control"], "public, max-age=31536000, s-maxage=31536000, immutable");
  assert.equal(sent.headers["x-content-type-options"], "nosniff");
  assert.equal(sent.headers.vary, undefined);
  assert.deepEqual(Buffer.from(sent.body), JPEG_BYTES);
  assert.equal(database.outsideCalls.length, 1);
  assert.equal(database.outsideCalls[0].address, `https://www.bungie.net${path}`);
  assert.equal(database.outsideCalls[0].options.redirect, "error");
  assert.ok(database.outsideCalls[0].options.signal);

  const wikiSent = await callRoute(imageRoute, { query: { token: pictureToken("/images/a/ab/Rasputin.png", "destiny.wiki.gallery") } });
  assert.equal(wikiSent.status, 200);
  assert.equal(database.outsideCalls[1].address, "https://destiny.wiki.gallery/images/a/ab/Rasputin.png");
});

await check("image route: only raster pictures are relayed, with locked down headers", async () => {
  const path = "/common/destiny2_content/screenshots/svgcheck.jpg";
  upstreamPlan = async () => {
    return new Response("<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>", { status: 200, headers: { "content-type": "image/svg+xml" } });
  };
  const refused = await callRoute(imageRoute, { query: { token: pictureToken(path) } });
  assert.equal(refused.status, 404);
  upstreamPlan = async () => {
    return new Response(JPEG_BYTES, { status: 200, headers: { "content-type": "image/jpeg" } });
  };
  const sent = await callRoute(imageRoute, { query: { token: pictureToken(path) } });
  assert.equal(sent.status, 200);
  assert.equal(sent.headers["content-security-policy"], "default-src 'none'; sandbox");
  assert.equal(sent.headers["content-disposition"], "inline");
});

await check("image route: a token that is not ours never reaches the network", async () => {
  database.outsideCalls.length = 0;
  const handle = uploadHandle(`${randomUUID()}/${randomUUID()}.png`);
  const token = pictureToken("/common/destiny2_content/screenshots/1.jpg");
  let swapped = "A";
  if (token[20] === "A") {
    swapped = "B";
  }
  const tampered = `${token.slice(0, 20)}${swapped}${token.slice(21)}`;
  for (const text of [handle, tampered, "~garbage-garbage-garbage-garbage-garbage-1234", "https://www.bungie.net/common/a.jpg", "/common/a.jpg"]) {
    const sent = await callRoute(imageRoute, { query: { token: text } });
    assert.equal(sent.status, 404, text);
    assert.equal(sent.headers["cache-control"], "public, s-maxage=300");
  }
  assert.equal(database.outsideCalls.length, 0);
});

await check("image route: missing pictures are a short cached 404, trouble upstream is a 502", async () => {
  const token = pictureToken("/common/destiny2_content/screenshots/404.jpg");
  upstreamPlan = async () => { return new Response("gone", { status: 404 }); };
  let sent = await callRoute(imageRoute, { query: { token } });
  assert.equal(sent.status, 404);
  assert.equal(sent.headers["cache-control"], "public, s-maxage=300");
  upstreamPlan = async () => { return new Response("gone", { status: 410 }); };
  assert.equal((await callRoute(imageRoute, { query: { token } })).status, 404);
  upstreamPlan = async () => { return new Response("boom", { status: 503 }); };
  sent = await callRoute(imageRoute, { query: { token } });
  assert.equal(sent.status, 502);
  assert.equal(sent.headers["cache-control"], "no-store");
  upstreamPlan = async () => { throw new Error("connection reset"); };
  sent = await callRoute(imageRoute, { query: { token } });
  assert.equal(sent.status, 502);
  assert.equal(sent.headers["cache-control"], "no-store");
  upstreamPlan = async () => { return new Response("<html>hello</html>", { status: 200, headers: { "content-type": "text/html" } }); };
  assert.equal((await callRoute(imageRoute, { query: { token } })).status, 404);
  upstreamPlan = async () => { return new Response(JPEG_BYTES, { status: 200, headers: { "content-type": "image/jpeg", "content-length": String(9 * 1024 * 1024) } }); };
  assert.equal((await callRoute(imageRoute, { query: { token } })).status, 404);
  upstreamPlan = null;
});

// ---------------------------------------------------------------------------
// Uploads and question replies
// ---------------------------------------------------------------------------

// Finds every picture address a reply could hold.
function leaks(value) {
  const text = JSON.stringify(value);
  return ["bungie.net", "destiny.wiki.gallery", "destinypedia", "/common/", "/img/", "supabase", "storage/v1", "image_path", "image_url", "\"/images/"].filter((needle) => {
    return text.includes(needle);
  });
}

await check("upload: the server keeps the file and gives back a handle, never an address", async () => {
  database.storageCalls.length = 0;
  const headers = signedIn("owner-session-token-0123456789");
  const sent = await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/png", data: PNG_BYTES.toString("base64") } });
  assert.equal(sent.status, 200);
  assert.deepEqual(Object.keys(sent.body), ["upload"]);
  assert.deepEqual(leaks(sent.body), []);
  const path = readUploadHandle(sent.body.upload);
  assert.ok(path.startsWith(`${ownerId}/`));
  assert.ok(path.endsWith(".png"));
  assert.deepEqual(database.storage.get(path), PNG_BYTES);
  assert.equal(database.storageCalls[0].method, "POST");

  assert.equal((await callRoute(uploadRoute, { method: "POST", body: { content_type: "image/png", data: "AAAA" } })).status, 401);
  assert.equal((await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/gif", data: "AAAA" } })).status, 400);
  assert.equal((await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/png" } })).status, 400);
  assert.equal((await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/png", data: Buffer.from("not an image at all").toString("base64") } })).status, 400);
  assert.equal((await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/jpeg", data: PNG_BYTES.toString("base64") } })).status, 400);
  const tooBig = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(3 * 1024 * 1024)]);
  const bigSent = await callRoute(uploadRoute, { method: "POST", headers, body: { content_type: "image/png", data: tooBig.toString("base64") } });
  assert.equal(bigSent.status, 413);
  assert.equal(bigSent.body.message, "Images can be up to 3 MB.");
  assert.equal((await callRoute(uploadRoute, { method: "GET", headers })).status, 405);
});

// A question body the form would send.
function questionBody(extra) {
  return { category: "weapon", games: ["d2"], prompt: "Which rocket launcher has Wolfpack Rounds?", choices: ["Gjallarhorn", "Two-Tailed Fox"], answer: 0, ...extra };
}

// Uploads a picture as `token`'s user and returns the handle.
async function uploadAs(token, bytes, contentType) {
  const sent = await callRoute(uploadRoute, { method: "POST", headers: signedIn(token), body: { content_type: contentType, data: bytes.toString("base64") } });
  assert.equal(sent.status, 200);
  return sent.body.upload;
}

await check("questions: replies carry has_image and image_version, no address and no path", async () => {
  const ownerHeaders = signedIn("owner-session-token-0123456789");
  const handle = await uploadAs("owner-session-token-0123456789", PNG_BYTES, "image/png");
  const created = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: handle }) });
  assert.equal(created.status, 200);
  const question = created.body.question;
  assert.equal(question.has_image, true);
  assert.match(question.image_version, /^[0-9a-f]{12}$/);
  assert.deepEqual(leaks(created.body), []);
  const stored = database.questions.find((row) => { return row.id === question.id; });
  assert.ok(stored.image_path.startsWith(`${ownerId}/`));

  const listed = await callRoute(mineRoute, { method: "GET", headers: ownerHeaders });
  assert.deepEqual(leaks(listed.body), []);
  assert.ok(listed.body.questions.every((entry) => { return typeof entry.has_image === "boolean"; }));
  assert.equal(listed.body.questions.find((entry) => { return entry.id === noPicture.id; }).image_version, null);

  const adminListed = await callRoute(adminRoute, { method: "GET", headers: signedIn("admin-session-token-0123456789"), query: { status: "pending" } });
  assert.deepEqual(leaks(adminListed.body), []);

  const publicListed = await callRoute(publicRoute, { method: "GET", query: {} });
  assert.deepEqual(leaks(publicListed.body), []);
  assert.ok(publicListed.body.questions.every((entry) => { return Object.hasOwn(entry, "has_image"); }));

  // The picture of the new question is the owner's to fetch by id.
  const fetched = await callRoute(imageRoute, { query: { id: question.id, v: question.image_version }, headers: ownerHeaders });
  assert.equal(fetched.status, 200);
  assert.deepEqual(Buffer.from(fetched.body), PNG_BYTES);
});

await check("questions: only your own upload can be attached, and a path from the browser is ignored", async () => {
  const ownerHeaders = signedIn("owner-session-token-0123456789");
  const othersHandle = await uploadAs("other-session-token-0123456789", PNG_BYTES, "image/png");
  const refused = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: othersHandle }) });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.field, "image");
  const forged = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: `${ownerId}/${randomUUID()}.png` }) });
  assert.equal(forged.status, 400);
  const rawPath = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image_path: pending.image_path }) });
  assert.equal(rawPath.status, 200);
  assert.equal(rawPath.body.question.has_image, false);
  // The author route never lets even an admin attach another account's upload.
  const adminSent = await callRoute(mineRoute, { method: "POST", headers: signedIn("admin-session-token-0123456789"), body: questionBody({ image: othersHandle }) });
  assert.equal(adminSent.status, 400);
});

await check("questions: deleting one question keeps a picture another still uses", async () => {
  const ownerHeaders = signedIn("owner-session-token-0123456789");
  const handle = await uploadAs("owner-session-token-0123456789", PNG_BYTES, "image/png");
  const first = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: handle }) });
  const second = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: handle }) });
  const sharedPath = database.questions.find((row) => { return row.id === first.body.question.id; }).image_path;
  const removedFirst = await callRoute(mineRoute, { method: "DELETE", headers: ownerHeaders, query: { id: first.body.question.id } });
  assert.equal(removedFirst.status, 200);
  assert.ok(database.storage.has(sharedPath));
  const removedSecond = await callRoute(mineRoute, { method: "DELETE", headers: ownerHeaders, query: { id: second.body.question.id } });
  assert.equal(removedSecond.status, 200);
  assert.equal(database.storage.has(sharedPath), false);
});

await check("questions: editing keeps, replaces or removes the picture", async () => {
  const ownerHeaders = signedIn("owner-session-token-0123456789");
  const handle = await uploadAs("owner-session-token-0123456789", PNG_BYTES, "image/png");
  const created = await callRoute(mineRoute, { method: "POST", headers: ownerHeaders, body: questionBody({ image: handle }) });
  const id = created.body.question.id;
  const firstPath = database.questions.find((row) => { return row.id === id; }).image_path;

  const keptPrompt = await callRoute(mineRoute, { method: "PATCH", headers: ownerHeaders, body: { id, prompt: "A new wording for the question?" } });
  assert.equal(keptPrompt.status, 200);
  assert.equal(database.questions.find((row) => { return row.id === id; }).image_path, firstPath);
  assert.ok(database.storage.has(firstPath));
  assert.equal(keptPrompt.body.question.has_image, true);

  const keptExplicit = await callRoute(mineRoute, { method: "PATCH", headers: ownerHeaders, body: { id, image: "keep" } });
  assert.equal(keptExplicit.status, 200);
  assert.equal(database.questions.find((row) => { return row.id === id; }).image_path, firstPath);

  const replacement = await uploadAs("owner-session-token-0123456789", WEBP_BYTES, "image/webp");
  const replaced = await callRoute(mineRoute, { method: "PATCH", headers: ownerHeaders, body: { id, image: replacement } });
  assert.equal(replaced.status, 200);
  const secondPath = database.questions.find((row) => { return row.id === id; }).image_path;
  assert.notEqual(secondPath, firstPath);
  assert.equal(database.storage.has(firstPath), false);
  assert.notEqual(replaced.body.question.image_version, created.body.question.image_version);

  const removed = await callRoute(mineRoute, { method: "PATCH", headers: ownerHeaders, body: { id, image: null } });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.question.has_image, false);
  assert.equal(removed.body.question.image_version, null);
  assert.equal(database.storage.has(secondPath), false);

  const adminHeaders = signedIn("admin-session-token-0123456789");
  const adminHandle = await uploadAs("admin-session-token-0123456789", PNG_BYTES, "image/png");
  const adminEdited = await callRoute(adminRoute, { method: "PATCH", headers: adminHeaders, body: { id, edit: { prompt: "Admin changed the words?", image: adminHandle } } });
  assert.equal(adminEdited.status, 200);
  assert.equal(adminEdited.body.question.has_image, true);
  assert.deepEqual(leaks(adminEdited.body), []);
  const adminKept = await callRoute(adminRoute, { method: "PATCH", headers: adminHeaders, body: { id, edit: { prompt: "Changed again by an admin?" } } });
  assert.equal(adminKept.body.question.has_image, true);
});

// ---------------------------------------------------------------------------
// Site picture files: the page shows them as blob: pictures too
// ---------------------------------------------------------------------------

await check("imageAddress accepts site picture files and refuses the rest", async () => {
  const { imageAddress } = await import("../main-site/js/image-blob.js");
  for (const path of ["/DCT-192-v2.png", "/images/ghost.png", "/images/games/close-up.webp", "/a/b_c-d.JPG", "/x.svg"]) {
    assert.equal(imageAddress(path), path, path);
  }
  const refused = [
    "images/ghost.png",
    "//example.com/x.png",
    "/images/../secret.png",
    "/images//x.png",
    "/api/image.png",
    "/./api/image.png",
    "/images/./x.png",
    "/.hidden/x.png",
    "/api/page.png",
    "/images/ghost.txt",
    "/images/ghost.png?x=1",
    "/images/ghost.png#x",
    "https://example.com/x.png",
    "blob:http://localhost/1",
    "data:image/png;base64,AAAA",
    "/sw.js",
    `/${"a".repeat(250)}.png`,
    ""
  ];
  for (const text of refused) {
    assert.equal(imageAddress(text), null, text);
  }
  assert.ok(imageAddress("~" + "A".repeat(60)).startsWith("/api/image?token="));
});

await check("no site file is written as <img src=\"/...\" in the page code", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const roots = ["main-site/index.html", "main-site/404.html"];
  for (const folder of ["main-site/js", "main-site/js/games", "main-site/js/play", "main-site/js/engine"]) {
    for (const name of readdirSync(folder)) {
      if (name.endsWith(".js")) {
        roots.push(`${folder}/${name}`);
      }
    }
  }
  for (const file of roots) {
    const text = readFileSync(file, "utf8");
    assert.ok(!/<img[^>]*\ssrc="\//.test(text), `${file} has an <img> with a site src`);
  }
});

console.log(`images (in process): ok (${checkCount} checks)`);

// ---------------------------------------------------------------------------
// Against a running harness server (optional)
// ---------------------------------------------------------------------------

const serverAddress = process.env.IMAGE_TEST_SERVER;
if (serverAddress) {
  await runServerChecks(serverAddress);
} else {
  console.log("images (server): skipped, set IMAGE_TEST_SERVER to run it");
}

// Real fetch for the server part, saved before the fake replaced it.
async function runServerChecks(base) {
  const nativeFetch = globalThis.nativeFetch;
  assert.ok(nativeFetch, "the native fetch was not kept");
  // Asks the server for a path and returns { status, headers, text }.
  async function get(path, options) {
    const response = await nativeFetch(`${base}${path}`, options);
    return { status: response.status, headers: response.headers, text: await response.text() };
  }

  let serverChecks = 0;
  async function serverCheck(name, run) {
    try {
      await run();
    } catch (error) {
      console.error(`FAILED (server): ${name}`);
      throw error;
    }
    serverChecks += 1;
  }

  await serverCheck("no reply holds a picture address", async () => {
    const paths = [
      "/api/infobase?table=weapons&page=0",
      "/api/infobase?table=weapons&page=1",
      "/api/infobase?table=armor&page=0",
      "/api/infobase?table=characters",
      "/api/infobase?table=weapons&version=1",
      "/api/infobase?table=weapons&names=1",
      "/api/questions",
    ];
    for (const path of paths) {
      const reply = await get(path);
      assert.equal(reply.status, 200, path);
      for (const needle of ["/common/", "\"/img/", "supabase", "storage/v1", "image_path", "image_url", "destiny.wiki.gallery"]) {
        assert.equal(reply.text.includes(needle), false, `${path} holds ${needle}`);
      }
    }
    const bundle = await get("/api/infobase?bundle=1");
    assert.equal(bundle.status, 200);
    for (const needle of ["/common/", "\"/img/", "supabase", "image_path"]) {
      assert.equal(bundle.text.includes(needle), false, `bundle holds ${needle}`);
    }
    const page = JSON.parse((await get("/api/infobase?table=weapons&page=0")).text);
    const withPicture = page.rows.filter((row) => { return row.bungie && row.bungie.d2 && row.bungie.d2.image; });
    assert.ok(withPicture.length > 100);
    assert.ok(withPicture.every((row) => { return /^~[A-Za-z0-9_-]{40,400}$/.test(row.bungie.d2.image); }));
    assert.ok(page.rows.some((row) => { return Array.isArray(row.aims); }));
    const version = JSON.parse((await get("/api/infobase?table=weapons&version=1")).text).version;
    assert.match(version, /\/t1-[0-9a-f]{6}$/);
  });

  await serverCheck("the image route answers on the real handler", async () => {
    assert.equal((await get("/api/image")).status, 400);
    assert.equal((await get("/api/image?token=nope")).status, 404);
    assert.equal((await get("/api/image?id=nope")).status, 404);
    assert.equal((await get("/api/image?id=00000000-0000-0000-0000-000000000000")).status, 404);
    assert.equal((await get("/api/image?id=00000000-0000-0000-0000-000000000000", { method: "POST" })).status, 405);
    // (The harness cannot look up sessions, so the 401 is checked in process above.)
  });

  await serverCheck("start, context and replay carry tokens while the stored data keeps paths", async () => {
    const { GameSession } = await import("../main-site/js/engine/session.js");
    const { packLog } = await import("../main-site/js/engine/record.js");
    const { parseSeed } = await import("../main-site/js/engine/seed.js");
    const { getGame } = await import("../main-site/js/games/index.js");
    const clientKey = `images-test-${randomUUID().replaceAll("-", "").slice(0, 24)}`;
    // Posts JSON and returns the parsed reply with its status.
    async function post(path, body) {
      const response = await nativeFetch(`${base}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: response.status, json: await response.json() };
    }
    for (const gameId of ["close-up", "flavour-text", "flavour-text-armour"]) {
      const definition = getGame(gameId);
      const started = await post("/api/game/start", { client_key: clientKey, game: gameId, rules: definition.rulesVersion });
      assert.equal(started.status, 200, gameId);
      const text = JSON.stringify(started.json.context);
      assert.equal(text.includes("/common/"), false, `${gameId} start holds a path`);
      assert.ok(/~[A-Za-z0-9_-]{40,}/.test(text), `${gameId} start holds tokens`);

      // The stored row keeps raw paths.
      const rows = await runSql(`select context::text as text from destinycorridors_games where id = '${started.json.game_id}'`);
      assert.ok(rows.includes("/common/"), `${gameId} stored row holds paths`);
      assert.equal(/~[A-Za-z0-9_-]{40,}/.test(rows), false, `${gameId} stored row holds tokens`);

      // The same seed through /api/game/context gives the same tokens, edge cacheable.
      const contextReply = await get(`/api/game/context?game=${gameId}&seed=${started.json.seed}`);
      assert.equal(contextReply.status, 200);
      assert.equal(contextReply.text.includes("/common/"), false);
      assert.deepEqual(JSON.parse(contextReply.text).context, started.json.context);
      assert.match(contextReply.headers.get("cache-control"), /s-maxage=300/);
    }

    // A whole Close Up game: played on the page's tokens, judged on the paths.
    const closeUp = getGame("close-up");
    const started = await post("/api/game/start", { client_key: clientKey, game: "close-up", rules: closeUp.rulesVersion });
    const seed = parseSeed(started.json.seed);
    const rawContext = JSON.parse(await runSql(`select context::text as text from destinycorridors_games where id = '${started.json.game_id}'`));
    let now = 0;
    const session = new GameSession(closeUp, seed, rawContext, { clock: () => { return now; } });
    for (let pictureIndex = 0; pictureIndex < 10; pictureIndex += 1) {
      now += 1500;
      session.act({ guess: session.state.questions[pictureIndex].answer });
      if (pictureIndex < 9) {
        session.act({ next: true });
      }
    }
    assert.ok(session.over);
    const packed = await packLog(session.log);
    const saved = await post("/api/replay/save", { game: "close-up", seed: started.json.seed, context: started.json.context, packed });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    const storedReplay = await runSql(`select context::text as text from destinycorridors_replays where id = '${saved.json.id}'`);
    assert.ok(storedReplay.includes("/common/"));
    assert.equal(/~[A-Za-z0-9_-]{40,}/.test(storedReplay), false);
    assert.deepEqual(JSON.parse(storedReplay), rawContext);
    const replayReply = await get(`/api/replay?id=${saved.json.id}`);
    assert.equal(replayReply.status, 200);
    assert.equal(replayReply.text.includes("/common/"), false);
    assert.deepEqual(JSON.parse(replayReply.text).context, started.json.context);

    // A page cached from before tokens may still send raw paths: also accepted.
    const oldPage = await post("/api/replay/save", { game: "close-up", seed: started.json.seed, context: rawContext, packed });
    assert.equal(oldPage.status, 200);
    // A token that is not ours is refused.
    const forged = JSON.parse(JSON.stringify(started.json.context));
    forged.q[0].i = `~${"A".repeat(60)}`;
    const refused = await post("/api/replay/save", { game: "close-up", seed: started.json.seed, context: forged, packed });
    assert.equal(refused.status, 400);
    assert.equal(refused.json.error, "bad_replay");

    // Finishing judges the stored (raw) context. The harness clock is moved
    // on so the game's fifteen seconds have really passed.
    await nativeFetch(`${base}/__test/clock`, { method: "POST", body: JSON.stringify({ offsetMilliseconds: 17000 }) });
    const finished = await post("/api/game/finish", { game_id: started.json.game_id, client_key: clientKey, log: packed });
    await nativeFetch(`${base}/__test/clock`, { method: "POST", body: JSON.stringify({ offsetMilliseconds: 0 }) });
    assert.equal(finished.status, 200, JSON.stringify(finished.json));
    assert.equal(JSON.stringify(finished.json).includes("/common/"), false);
  });

  console.log(`images (server): ok (${serverChecks} checks)`);

  // Runs SQL on the harness database and returns the first column of the
  // first row as text (the harness answers psql output).
  async function runSql(sql) {
    const response = await nativeFetch(`${base}/__test/sql`, { method: "POST", body: JSON.stringify({ sql }) });
    const reply = await response.json();
    return String(reply.output).split("\n").filter((line) => { return line.trim() !== ""; }).join("\n").trim();
  }
}
