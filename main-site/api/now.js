// The time, for things every player has to see at the same moment however wrong
// their own clock is (the weather in Fishing, js/fishing/shared-clock.js).
//
// GET, no input, nothing stored. It answers { now }: milliseconds since 1970,
// read as late as possible.

export default function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "method_not_allowed" });
    return;
  }
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ now: Date.now() });
}
