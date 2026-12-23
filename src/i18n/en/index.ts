import type { Dictionary } from '../translate';
import { dialogues } from './dialogues';
import { danek } from './danek';
import { aftermath } from './aftermath';
import { epilogue } from './epilogue';
import { world } from './world';
import { ui } from './ui';
import { templates } from './templates';

/** Cały angielski słownik: polski tekst → angielski. */
export const EN: Dictionary = {
  ...dialogues,
  ...danek,
  ...aftermath,
  ...epilogue,
  ...world,
  ...ui,
  ...templates,
};
