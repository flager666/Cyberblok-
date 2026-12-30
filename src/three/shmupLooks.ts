/**
 * Which model and which light colour a shooter enemy wears. The tank and the square gun turret
 * were drawn in two colours but generated once (with red lights); the second colour is painted
 * onto the lit texels of the texture.
 */
export interface EnemyLook {
  /** the square gun turret instead of the tank (every other turret) */
  bunker: boolean;
  /** hue in degrees the red lights are repainted to; null keeps them as drawn */
  lightHue: number | null;
}

export const TANK_GREEN_HUE = 112;
export const BUNKER_PURPLE_HUE = 285;

export function enemyLook(kind: string, id: number, stage: number): EnemyLook {
  // violet lights announce the violet salvo
  if (kind === 'battery') return { bunker: false, lightHue: BUNKER_PURPLE_HUE };
  if (kind !== 'turret') return { bunker: false, lightHue: null };
  const bunker = id % 2 === 0;
  return { bunker, lightHue: stage === 1 ? (bunker ? BUNKER_PURPLE_HUE : TANK_GREEN_HUE) : null };
}

/** how much of the hull's brightness is kept: the shooter's lighting washes the drawn paint out */
export const HULL_SHADE = 0.7;

/**
 * Grades an RGBA texture of a drawn model: hull texels are darkened, lights stay as bright as they
 * are. Red and orange-red lights turn to `hue` (null keeps them); green ones are only recognised.
 * Hull paint, rust and hazard stripes are either less saturated or of another hue.
 */
export function gradeDrawnTexels(data: Uint8ClampedArray, hue: number | null): void {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    // a light: value above 35 %, saturation above 55 %
    const vivid = max >= 90 && max - min >= max * 0.55;
    const redHue = max === r ? (60 * (g - b)) / (max - min) : 180;
    const red = vivid && redHue >= -25 && redHue <= 28;
    const green = vivid && max === g && Math.abs((60 * (b - r)) / (max - min)) <= 30;
    if (!red && !green) {
      data[i] = r * HULL_SHADE;
      data[i + 1] = g * HULL_SHADE;
      data[i + 2] = b * HULL_SHADE;
    } else if (red && hue !== null) {
      const h = hue / 60;
      const x = min + (max - min) * (1 - Math.abs((h % 2) - 1));
      const sector = Math.floor(h) % 6;
      data[i] = [max, x, min, min, x, max][sector];
      data[i + 1] = [x, max, max, x, min, min][sector];
      data[i + 2] = [min, min, x, max, max, x][sector];
    }
  }
}
