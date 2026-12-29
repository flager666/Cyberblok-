import type { CyberRun, Difficulty } from './cyberspaceEngine';

/** What the player keeps between flights through cyberspace, on this device only. */

const DIFFICULTY_KEY = 'cyberblok4_cyber_difficulty_v1';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export const DIFFICULTY_LABELS: Record<Difficulty, { name: string; hint: string }> = {
  easy: { name: 'ŁATWY', hint: 'Słabsi wrogowie, wolniejsze pociski, +1 tarcza' },
  normal: { name: 'NORMALNY', hint: 'Walka tak, jak ją zaplanowano' },
  hard: { name: 'TRUDNY', hint: 'Twardsi i szybsi wrogowie, wynik ×1,5' },
};

export function isDifficulty(v: unknown): v is Difficulty {
  return DIFFICULTIES.includes(v as Difficulty);
}

export function loadDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(DIFFICULTY_KEY);
    return isDifficulty(v) ? v : 'normal';
  } catch {
    return 'normal';
  }
}

export function saveDifficulty(d: Difficulty): void {
  try {
    localStorage.setItem(DIFFICULTY_KEY, d);
  } catch {
    /* storage unavailable: the choice lasts for this session */
  }
}

export type FlightGrade = 'S' | 'A' | 'B' | 'C';

/** One finished flight, as the summary shows it. */
export interface FlightResult extends CyberRun {
  score: number;
}

/**
 * Losses decide the grade: every lost ship and every „Ponów” costs points, a long kill chain earns
 * up to 10 back. S needs a clean flight, a single retry already rules out an A.
 */
export function flightPoints(r: Pick<CyberRun, 'shipsLost' | 'retries' | 'bestCombo'>): number {
  return 90 + Math.min(10, r.bestCombo / 3) - r.shipsLost * 8 - r.retries * 10;
}

export function flightGrade(r: Pick<CyberRun, 'shipsLost' | 'retries' | 'bestCombo'>): FlightGrade {
  const p = flightPoints(r);
  return p >= 95 ? 'S' : p >= 75 ? 'A' : p >= 50 ? 'B' : 'C';
}

/** XP for the first A or S, once per playthrough. */
export const GRADE_XP = 25;
export const GRADE_XP_SOURCE = 'milestone:cyber_grade';
export function gradeEarnsXp(grade: FlightGrade): boolean {
  return grade === 'S' || grade === 'A';
}

const RECORDS_KEY = 'cyberblok4_cyber_records_v1';

export interface FlightRecord {
  score: number;
  grade: FlightGrade;
}
export type FlightRecords = Partial<Record<Difficulty, FlightRecord>>;

export function loadRecords(): FlightRecords {
  try {
    const raw = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? '{}') as Record<string, unknown> | null;
    const out: FlightRecords = {};
    for (const d of DIFFICULTIES) {
      const r = raw?.[d] as Partial<FlightRecord> | undefined;
      if (r && Number.isFinite(r.score) && ['S', 'A', 'B', 'C'].includes(String(r.grade))) {
        out[d] = { score: Number(r.score), grade: r.grade as FlightGrade };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Compares a flight with the record of its difficulty (the easiest one used on the way) and stores
 * it when it is better. Returns the score to beat before this flight, 0 if there was none.
 */
export function submitFlight(r: FlightResult): { previous: number; isRecord: boolean } {
  const records = loadRecords();
  const previous = records[r.easiest]?.score ?? 0;
  const isRecord = r.score > previous;
  if (isRecord) {
    try {
      localStorage.setItem(
        RECORDS_KEY,
        JSON.stringify({ ...records, [r.easiest]: { score: r.score, grade: flightGrade(r) } })
      );
    } catch {
      /* storage unavailable: the summary still shows the result */
    }
  }
  return { previous, isRecord };
}
