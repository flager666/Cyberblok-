/**
 * Klient ElevenLabs. Klucz podaje serwer proxy środowiska (sekret sieciowy dla
 * api.elevenlabs.io) albo zmienna ELEVENLABS_API_KEY. Nigdy nie trafia do repo ani do gry.
 */
export const MODEL = 'eleven_v4';
const BASE = process.env.ELEVENLABS_BASE_URL ?? 'https://api.elevenlabs.io';
const KEY = process.env.ELEVENLABS_API_KEY?.trim() || 'set-by-network-proxy';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function callApi(path: string, body: unknown): Promise<Response> {
  const form = body instanceof FormData;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, ...(form ? {} : { 'Content-Type': 'application/json' }) },
      body: form ? body : JSON.stringify(body),
    });
    if (res.ok) return res;
    const text = (await res.text()).slice(0, 400);
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    throw new ApiError(res.status, `${path}: HTTP ${res.status} ${text}`);
  }
}
