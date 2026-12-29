import type { Difficulty } from './cyberspaceEngine';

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
