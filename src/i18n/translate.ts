/** Szukanie tłumaczenia po polskim tekście. Czysta logika, bez stanu języka. */

export type Dictionary = Readonly<Record<string, string>>;

interface Template {
  regex: RegExp;
  /** Numery `{n}` w kolejności występowania w kluczu. */
  slots: number[];
  target: string;
  /** Długość stałego tekstu: dokładniejszy szablon ma pierwszeństwo. */
  weight: number;
}

const POLISH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const CACHE_LIMIT = 4000;

function compile(key: string, target: string): Template {
  const slots: number[] = [];
  let weight = 0;
  const source = key
    .split(/(\{\d+\})/)
    .map((part) => {
      const slot = /^\{(\d+)\}$/.exec(part);
      if (slot) {
        slots.push(Number(slot[1]));
        return '([\\s\\S]*?)';
      }
      weight += part.length;
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('');
  return { regex: new RegExp(`^${source}$`), slots, target, weight };
}

export function createTranslator(
  dict: Dictionary,
  onMissing: (text: string) => void = () => {}
): (text: string) => string {
  const templates = Object.entries(dict)
    .filter(([key]) => /\{\d+\}/.test(key))
    .map(([key, target]) => compile(key, target))
    .sort((a, b) => b.weight - a.weight);
  const cache = new Map<string, string>();

  /** `null`, gdy tekstu nie da się przetłumaczyć w całości. */
  const lookup = (text: string): string | null => {
    const lead = /^\s*/.exec(text)![0];
    const core = text.trim();
    if (!/\p{L}{2,}/u.test(core)) return text;
    const tail = text.slice(lead.length + core.length);
    const done = (s: string): string => lead + s + tail;

    if (Object.hasOwn(dict, core)) return done(dict[core]);

    for (const tpl of templates) {
      const m = tpl.regex.exec(core);
      if (!m) continue;
      return done(
        tpl.target.replace(/\{(\d+)\}/g, (_, n: string) => {
          const at = tpl.slots.indexOf(Number(n));
          return at < 0 ? '' : translate(m[at + 1]);
        })
      );
    }

    // Człony etykiety: „PIWNICA · POZIOM -2”.
    if (core.includes(' · ')) {
      return done(core.split(' · ').map(translate).join(' · '));
    }

    // Kilka znanych zdań sklejonych spacją (np. dopiski w podsumowaniu zakończenia).
    for (let i = core.indexOf('. '); i >= 0; i = core.indexOf('. ', i + 1)) {
      const head = core.slice(0, i + 1);
      if (Object.hasOwn(dict, head)) {
        return done(`${dict[head]} ${translate(core.slice(i + 2))}`);
      }
    }
    return null;
  };

  function translate(text: string): string {
    const cached = cache.get(text);
    if (cached !== undefined) return cached;
    const found = lookup(text);
    if (found === null && POLISH.test(text)) onMissing(text);
    const result = found ?? text;
    if (cache.size >= CACHE_LIMIT) cache.clear();
    cache.set(text, result);
    return result;
  }

  return translate;
}
