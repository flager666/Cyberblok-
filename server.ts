import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AllowedSpeaker =
  | 'fagatka'
  | 'flager'
  | 'kondzio'
  | 'witek'
  | 'melci'
  | 'rysiek'
  | 'sasiad'
  | 'ghost88'
  | 'system';

type TtsLang = 'pl' | 'en';
const LANGUAGE_NAMES: Record<TtsLang, string> = { pl: 'Polish', en: 'English' };

type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

interface VoiceProfile {
  voiceName: VoiceName;
  /** `{language}` jest podmieniane na język kwestii. */
  style: string;
}

const SPEAKER_VOICE_PROFILES: Record<AllowedSpeaker, VoiceProfile> = {
  fagatka: {
    voiceName: 'Puck',
    style:
      'Speak naturally in {language} as a cynical, dry, gritty young cyberpunk netrunner. Deadpan, street-smart, slightly tired tone.',
  },
  flager: {
    voiceName: 'Charon',
    style:
      'Speak naturally in {language} as a gruff, raspy, world-weary veteran mentor talking over an implant radio channel. Assertive and sarcastic.',
  },
  kondzio: {
    voiceName: 'Fenrir',
    style:
      'Speak naturally in {language} as an energetic, boastful, fast-talking tech-bro hologram with ironic enthusiasm.',
  },
  witek: {
    voiceName: 'Charon',
    style:
      'Speak naturally in {language} as a cold, heavy, menacing rogue AI core anomaly. Slow, resonant, ominous cadence.',
  },
  melci: {
    voiceName: 'Kore',
    style:
      'Speak naturally in {language} as a sharp, confident, slightly sarcastic street-smart young woman in a rainy neon city.',
  },
  rysiek: {
    voiceName: 'Fenrir',
    style:
      'Speak naturally in {language} as a crafty, fast-talking, slightly wheezy back-alley electronics scrap dealer haggling over vintage PC hardware.',
  },
  sasiad: {
    voiceName: 'Zephyr',
    style:
      'Speak naturally in {language} as a drowsy, zoned-out apartment neighbor half-lost in a podcast trance.',
  },
  ghost88: {
    voiceName: 'Puck',
    style:
      'Speak naturally in {language} as a nervous, excited late-night livestream caller with slightly rushed delivery.',
  },
  system: {
    voiceName: 'Zephyr',
    style:
      'Speak naturally in {language} as an atmospheric cyberpunk RPG narrator and neural implant system voice. Clear, calm, immersive storytelling pace.',
  },
};

const MAX_TEXT_LENGTH = 1200;
const MAX_CACHE_ENTRIES = 80;
const ttsAudioCache = new Map<string, Buffer>();

let geminiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: 'v1beta',
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return geminiClient;
}

function isAllowedSpeaker(value: unknown): value is AllowedSpeaker {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SPEAKER_VOICE_PROFILES, value);
}

function putInCache(key: string, wavBuffer: Buffer): void {
  if (ttsAudioCache.has(key)) {
    ttsAudioCache.delete(key);
  }
  ttsAudioCache.set(key, wavBuffer);
  if (ttsAudioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsAudioCache.delete(oldestKey);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractStatusCode(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.code === 'number') return rec.code;
  }
  return undefined;
}

async function synthesizeSpeechWav(
  text: string,
  speaker: AllowedSpeaker,
  lang: TtsLang
): Promise<Buffer> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('Brak skonfigurowanego klucza GEMINI_API_KEY po stronie serwera.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const profile = SPEAKER_VOICE_PROFILES[speaker];
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: profile.style.replace('{language}', LANGUAGE_NAMES[lang]),
                },
              } as Record<string, unknown>,
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: profile.voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Model TTS nie zwrócił danych audio.');
      }

      return Buffer.from(base64Audio, 'base64');
    } catch (err) {
      lastError = err;
      const status = extractStatusCode(err);
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt === 2) {
        throw err;
      }
      await sleep(350 * (attempt + 1));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Nie udało się wygenerować głosu.');
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      ttsConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/cyberblok-4-projekt.zip', (_req, res, next) => {
    const candidates = [
      path.resolve(__dirname, 'public', 'cyberblok-4-projekt.zip'),
      path.resolve(__dirname, 'dist', 'cyberblok-4-projekt.zip'),
    ];
    const zipPath = candidates.find((p) => fs.existsSync(p));
    if (zipPath) {
      res.download(zipPath, 'cyberblok-4-projekt.zip');
      return;
    }
    next();
  });

  app.post('/api/tts', async (req, res) => {
    const lang: TtsLang = req.body?.lang === 'en' ? 'en' : 'pl';
    const say = (pl: string, en: string): string => (lang === 'en' ? en : pl);
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!rawText) {
        res.status(400).json({ error: say('Brak tekstu do odczytania.', 'There is no text to read.') });
        return;
      }

      const clippedText = rawText.slice(0, MAX_TEXT_LENGTH);
      const speaker: AllowedSpeaker = isAllowedSpeaker(req.body?.speaker)
        ? req.body.speaker
        : 'system';

      const cacheKey = `${lang}:${speaker}:${clippedText}`;
      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        // Refresh LRU position
        ttsAudioCache.delete(cacheKey);
        ttsAudioCache.set(cacheKey, cached);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('X-TTS-Cache', 'HIT');
        res.send(cached);
        return;
      }

      const wavBuffer = await synthesizeSpeechWav(clippedText, speaker, lang);
      putInCache(cacheKey, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('X-TTS-Cache', 'MISS');
      res.send(wavBuffer);
    } catch (err) {
      const status = extractStatusCode(err);
      const message =
        err instanceof Error ? err.message : 'Błąd generowania mowy po stronie serwera.';
      console.error('[api/tts] Error:', message);

      const isKeyError =
        status === 401 ||
        status === 403 ||
        /API_KEY|API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message);

      if (isKeyError) {
        res.status(status && status >= 400 && status < 500 ? status : 403).json({
          error: say(
            'Klucz API Gemini został odrzucony. Sprawdź konfigurację w panelu Settings > Secrets.',
            'The Gemini API key was rejected. Check the configuration in Settings > Secrets.'
          ),
        });
        return;
      }
      if (status === 400) {
        res.status(400).json({
          error: say(
            `Błędne żądanie do usługi lektora AI (${message.slice(0, 180)}).`,
            `Bad request to the AI narrator service (${message.slice(0, 180)}).`
          ),
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: say(
            'Przekroczono chwilowy limit zapytań lektora AI. Spróbuj ponownie za moment.',
            'The AI narrator hit its request limit. Try again in a moment.'
          ),
        });
        return;
      }
      if (status === 503) {
        res.status(503).json({
          error: say(
            'Lektor AI wymaga aktywnego klucza GEMINI_API_KEY po stronie serwera.',
            'The AI narrator needs an active GEMINI_API_KEY on the server.'
          ),
        });
        return;
      }

      res.status(500).json({
        error: say(
          'Nie udało się wygenerować głosu lektora AI.',
          'Could not generate the AI narrator voice.'
        ),
      });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`[CyberBlok 4] Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[CyberBlok 4] Failed to start server:', err);
  process.exit(1);
});
