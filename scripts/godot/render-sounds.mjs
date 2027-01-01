/**
 * The game's sounds as WAV files. The old game makes them in code (src/game/audio.ts); this runs
 * that code in Chromium against an offline context, so the files are the very same sounds.
 *   npm --prefix scripts/godot run sounds
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { BEAM_FIRE, BEAM_WARN } from '../../src/game/cyberHazards.ts';
import { MECH_TUNING } from '../../src/game/cyberspaceEngine.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const to = new URL('../../godot/sounds/', import.meta.url).pathname;
const charge = (phase) => MECH_TUNING[phase].cannonTrack + MECH_TUNING[phase].cannonLock;

/** file: the calls that make it up */
const SOUNDS = {
  vulcan: [['playVulcanShot']],
  laser: [['playLaserShot']],
  explosion: [['playExplosion', false]],
  big_explosion: [['playExplosion', true]],
  powerup: [['playPowerup']],
  bomb: [['playSmartBomb']],
  hit: [['playHit']],
  orb_break: [['playOrbBreak']],
  warning: [['playBossWarning']],
  stage_clear: [['playStageClear']],
  transform: [['playBossWarning'], ['playGlitch']],
  dash: [['playFirewall']],
  beam_charge: [['playLaserCharge', BEAM_WARN]],
  beam_fire: [['playLaserBeam', BEAM_FIRE]],
  cannon_charge_2: [['playLaserCharge', charge(2)]],
  cannon_charge_3: [['playLaserCharge', charge(3)]],
  cannon_fire: [['playLaserBeam', MECH_TUNING[2].cannonFire], ['playExplosion', false]],
  stomp: [['playMechStomp']],
  clank: [['playMechClank']],
  step: [['playMechStep']],
  ignite: [['playJetIgnite']],
  surge: [['playEnergySurge']],
  arc: [['playArcCrackle']],
  power_up: [['playPowerUp']],
  radio: [['playRadioChirp']],
  click: [['playUiClick']],
  defeat: [['playDefeat']],
  victory: [['playVictory']],
  // the story
  level_up: [['playLevelUp']],
  glitch: [['playGlitch']],
  blik: [['playBlik']],
  bio_reset: [['playBioReset']],
  slap: [['playSlap']],
  shock: [['playShock']],
  dice: [['playDiceRoll']],
  check_success: [['playCheckSuccess']],
  check_fail: [['playCheckFail']],
  node_capture: [['playNodeCapture']],
  foot: [['playStep']],
  ...Object.fromEntries(
    ['fagatka', 'flager', 'kondzio', 'witek', 'melci', 'sasiad', 'ghost88', 'system', 'other'].map((who) => [`blip_${who}`, [['playDialogueBlip', who]]]),
  ),
  cable_click: [['playCableClick']],
  elevator: [['playElevatorRumble']],
  spark: [['playSpark']],
  monitor_off: [['playMonitorOff']],
  holo: [['playHoloMaterialize']],
  eye_flash: [['playEyeFlash']],
  crackle: [['noiseBurst', 0.028, 0.018, 2900]],
  ...Object.fromEntries(
    ['lighter', 'gravel_bike', 'notebook_thud', 'soldering_tap', 'lamp_out'].map((cue) => [`epilogue_${cue}`, [['playEpilogueCue', cue]]]),
  ),
};

/** What goes on and on behind a film: seconds of the loop, then the calls. The noise comes round
 *  every 2 or 4 seconds and the hum fits into it, so the loops are cut to that. */
const LOOPS = {
  prologue_exterior: [4, ['startPrologueAmbience'], ['setPrologueAmbiencePhase', 'exterior']],
  prologue_corridor: [4, ['startPrologueAmbience'], ['setPrologueAmbiencePhase', 'corridor']],
  prologue_capsule: [4, ['startPrologueAmbience'], ['setPrologueAmbiencePhase', 'capsule']],
  epilogue_day: [12, ['startEpilogueAmbience', 'day']],
  epilogue_evening: [12, ['startEpilogueAmbience', 'evening']],
  epilogue_horizon: [12, ['startEpilogueAmbience', 'horizon']],
};
/** Until the volumes have settled */
const SETTLE = 4;
/** The end of a loop runs into its beginning for so long */
const SEAM = 1;

const code = await build({
  entryPoints: [new URL('../../src/game/audio.ts', import.meta.url).pathname],
  bundle: true, write: false, format: 'iife', globalName: 'audio',
});
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addScriptTag({ content: code.outputFiles[0].text });

/** Mono samples of one sound, played from its start to silence. */
async function render(calls, seconds = 4) {
  const samples = await page.evaluate(async ([list, length]) => {
    const engine = Object.values(audio).find((v) => v && typeof v.playHit === 'function');
    const rate = 44100;
    const offline = new OfflineAudioContext(1, rate * length, rate);
    // delayed notes are scheduled at once, each at its own moment
    let now = 0;
    const late = [];
    const context = new Proxy(offline, {
      get(target, key) {
        if (key === 'currentTime') return now;
        if (key === 'state') return 'running';
        const v = target[key];
        return typeof v === 'function' ? v.bind(target) : v;
      },
    });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = now, ...rest) {
      start.call(this, when, ...rest);
    };
    const timeout = window.setTimeout;
    window.setTimeout = (f, ms) => late.push([now + ms / 1000, f]);
    // the pitch varies in Godot instead, a little at every shot
    const random = Math.random;
    engine.tone = new Proxy(engine.tone, {
      apply(f, self, args) {
        Math.random = () => 0.5;
        f.apply(self, args);
        Math.random = random;
      },
    });
    engine.ctx = context;
    engine.lastOrbBreak = -1e9;
    for (const [name, ...args] of list) engine[name](...args);
    while (late.length) {
      late.sort((a, b) => a[0] - b[0]);
      const [at, f] = late.shift();
      now = at;
      f();
    }
    delete engine.tone;
    window.clearInterval(engine.epilogueNodes?.crackleTimer);
    engine.prologueNodes = engine.epilogueNodes = null;
    window.setTimeout = timeout;
    AudioBufferSourceNode.prototype.start = start;
    return Array.from((await offline.startRendering()).getChannelData(0));
  }, [calls, seconds]);
  const loud = samples.findLastIndex((v) => Math.abs(v) > 0.0004);
  return samples.slice(0, loud + 1);
}

function wav(samples) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(44100, 24);
  out.writeUInt32LE(88200, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return out;
}

await mkdir(to, { recursive: true });
// written at full scale; the loudness each has in the game goes into a table
const loudness = {};
for (const [name, calls] of Object.entries(SOUNDS)) {
  const samples = await render(calls);
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!(peak > 0.005)) throw new Error(`${name} is silent`);
  loudness[name] = Number(peak.toFixed(4));
  await writeFile(`${to}${name}.wav`, wav(samples.map((v) => (v / peak) * 0.98)));
  console.log(name.padEnd(16), `${(samples.length / 44100).toFixed(2)} s`, `peak ${peak.toFixed(3)}`);
}
for (const [name, [length, ...calls]] of Object.entries(LOOPS)) {
  const all = await render(calls, SETTLE + length + SEAM);
  const [from, long, seam] = [SETTLE, length, SEAM].map((s) => s * 44100);
  const loop = Array.from({ length: long }, (_, i) => {
    const k = Math.min(1, i / seam);
    return (all[from + i] ?? 0) * k + (k < 1 ? (all[from + long + i] ?? 0) * (1 - k) : 0);
  });
  const peak = loop.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  loudness[`loop_${name}`] = Number(peak.toFixed(4));
  await writeFile(`${to}loop_${name}.wav`, wav(loop.map((v) => (v / peak) * 0.98)));
  console.log(name.padEnd(20), `${length} s`, `peak ${peak.toFixed(3)}`);
}
await writeFile(new URL('../../godot/data/loudness.json', import.meta.url), `${JSON.stringify(loudness, null, 2)}\n`);
await browser.close();
