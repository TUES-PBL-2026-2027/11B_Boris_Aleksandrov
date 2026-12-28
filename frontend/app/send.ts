const TRIES = 5;
const PAUSE_MS = 400;

// The mail carrier for every request to the clinic. Just after the laptop is switched on, some of
// Vercel's servers do not know its address yet and answer "no such address" (an error that starts
// with DNS). The letter never left, so sending it again is safe: nothing can be booked twice.
export async function send(path: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(path, init);
    const neverLeft = response.headers.get("x-vercel-error")?.startsWith("DNS_");
    if (!neverLeft || attempt === TRIES) return response;
    await new Promise((wake) => setTimeout(wake, PAUSE_MS));
  }
}
