// Where the site's Supabase Realtime service is. The key is the project's public
// one, meant to be in a page: row level security guards the tables, and the
// channels used here only pass messages on. Both live-pond.js and
// pond-headcount.js speak to it straight over a WebSocket (the Phoenix protocol),
// so no library is needed.

const PROJECT_HOST = "tkyyklkrnaxgosmjpvbi.supabase.co";
const PUBLIC_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRreXlrbGtybmF4Z29zbWpwdmJpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1NjA2NTQsImV4cCI6MjA3NDEzNjY1NH0.ZSPbSIMdgCeq7ZoQCSLifC_ajyy5uNvfI1tpnBvO-qQ";

export const REALTIME_ADDRESS = `wss://${PROJECT_HOST}/realtime/v1/websocket?apikey=${PUBLIC_KEY}&vsn=1.0.0`;

// How often a connection says it is still there, which Realtime asks for.
export const HEARTBEAT_MILLISECONDS = 25000;
// Waits before trying again after a connection broke; the last one repeats.
export const RETRY_MILLISECONDS = [2000, 5000, 15000, 30000, 60000];

// A random id for one visit: twelve small letters and digits.
export function newVisitId() {
  const letters = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  for (const number of crypto.getRandomValues(new Uint8Array(12))) {
    id = id + letters[number % letters.length];
  }
  return id;
}
