// Procedural Web Audio API synthesizer for industrial cyberpunk & PC Engine arcade feedback

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private epilogueNodes: {
    phase: 'day' | 'evening' | 'horizon';
    ducked: boolean;
    masterGain: GainNode;
    windGain: GainNode;
    windFilter: BiquadFilterNode;
    genGain: GainNode;
    droneGain: GainNode;
    sources: AudioScheduledSourceNode[];
    crackleTimer: number | null;
  } | null = null;

  private prologueNodes: {
    masterGain: GainNode;
    rainGain: GainNode;
    droneGain: GainNode;
    sources: AudioScheduledSourceNode[];
  } | null = null;

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.epilogueNodes && this.ctx) {
      const target = m ? 0.0001 : this.epilogueNodes.ducked ? 0.36 : 0.92;
      this.epilogueNodes.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
    if (this.prologueNodes && this.ctx) {
      const target = m ? 0.0001 : 0.85;
      this.prologueNodes.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.14);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(allowMuted = false): AudioContext | null {
    if ((!allowMuted && this.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const jitter = 1 + (Math.random() - 0.5) * 0.06;
    osc.type = type;
    osc.frequency.setValueAtTime(freq * jitter, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, gainVal = 0.09, filterFreq = 700) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public startEpilogueAmbience(phase: 'day' | 'evening' | 'horizon'): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    if (!this.epilogueNodes) {
      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(ctx.destination);

      // 4-second looping warm brown/pink noise buffer for Dead Zone wind & polytunnel rustle
      const bufLen = ctx.sampleRate * 4;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.045 * white) / 1.045;
        ch[i] = lastOut * 2.6;
      }

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(420, now);
      windFilter.Q.setValueAtTime(0.85, now);

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.setValueAtTime(0.16, now);
      const windLfoDepth = ctx.createGain();
      windLfoDepth.gain.setValueAtTime(185, now);
      windLfo.connect(windLfoDepth);
      windLfoDepth.connect(windFilter.frequency);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.065, now);

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);

      // Distant old combustion generator (no ICs: chugging 46Hz fundamental + 92Hz harmonic)
      const genOsc1 = ctx.createOscillator();
      genOsc1.type = 'sawtooth';
      genOsc1.frequency.setValueAtTime(46, now);

      const genOsc2 = ctx.createOscillator();
      genOsc2.type = 'triangle';
      genOsc2.frequency.setValueAtTime(92, now);

      const genFilter = ctx.createBiquadFilter();
      genFilter.type = 'lowpass';
      genFilter.frequency.setValueAtTime(145, now);

      const genPulseLfo = ctx.createOscillator();
      genPulseLfo.type = 'sine';
      genPulseLfo.frequency.setValueAtTime(6.8, now);
      const genPulseDepth = ctx.createGain();
      genPulseDepth.gain.setValueAtTime(0.014, now);

      const genGain = ctx.createGain();
      genGain.gain.setValueAtTime(0.028, now);
      genPulseLfo.connect(genPulseDepth);
      genPulseDepth.connect(genGain.gain);

      genOsc1.connect(genFilter);
      genOsc2.connect(genFilter);
      genFilter.connect(genGain);
      genGain.connect(masterGain);

      // Distant cold scanning-drone sub-hum over Nowa Warszawa (Act 3 horizon)
      const droneOsc = ctx.createOscillator();
      droneOsc.type = 'sawtooth';
      droneOsc.frequency.setValueAtTime(58, now);

      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(190, now);

      const droneLfo = ctx.createOscillator();
      droneLfo.type = 'sine';
      droneLfo.frequency.setValueAtTime(0.32, now);
      const droneLfoGain = ctx.createGain();
      droneLfoGain.gain.setValueAtTime(75, now);
      droneLfo.connect(droneLfoGain);
      droneLfoGain.connect(droneFilter.frequency);

      const droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.0001, now);

      droneOsc.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(masterGain);

      const sources: AudioScheduledSourceNode[] = [
        windSrc,
        windLfo,
        genOsc1,
        genOsc2,
        genPulseLfo,
        droneOsc,
        droneLfo,
      ];
      sources.forEach((s) => s.start(now));

      const crackleTimer = window.setInterval(() => {
        if (!this.epilogueNodes || this.muted || this.epilogueNodes.phase !== 'evening') return;
        if (Math.random() < 0.42) {
          this.noiseBurst(0.028, 0.018, 2200 + Math.random() * 1400);
        }
      }, 680);

      this.epilogueNodes = {
        phase,
        ducked: false,
        masterGain,
        windGain,
        windFilter,
        genGain,
        droneGain,
        sources,
        crackleTimer,
      };
    }

    const nodes = this.epilogueNodes;
    nodes.phase = phase;
    const now = ctx.currentTime;
    const masterTarget = this.muted ? 0.0001 : nodes.ducked ? 0.36 : 0.92;
    nodes.masterGain.gain.setTargetAtTime(masterTarget, now, 0.25);

    if (phase === 'day') {
      nodes.windFilter.frequency.setTargetAtTime(430, now, 0.45);
      nodes.windGain.gain.setTargetAtTime(0.072, now, 0.45);
      nodes.genGain.gain.setTargetAtTime(0.032, now, 0.45);
      nodes.droneGain.gain.setTargetAtTime(0.0001, now, 0.45);
    } else if (phase === 'evening') {
      nodes.windFilter.frequency.setTargetAtTime(240, now, 0.5);
      nodes.windGain.gain.setTargetAtTime(0.024, now, 0.5);
      nodes.genGain.gain.setTargetAtTime(0.003, now, 0.5);
      nodes.droneGain.gain.setTargetAtTime(0.0001, now, 0.5);
    } else {
      nodes.windFilter.frequency.setTargetAtTime(340, now, 0.5);
      nodes.windGain.gain.setTargetAtTime(0.056, now, 0.5);
      nodes.genGain.gain.setTargetAtTime(0.0001, now, 0.5);
      nodes.droneGain.gain.setTargetAtTime(0.036, now, 0.65);
    }
  }

  public setEpilogueAmbienceDucked(ducked: boolean): void {
    if (!this.epilogueNodes || !this.ctx) return;
    this.epilogueNodes.ducked = ducked;
    const target = this.muted ? 0.0001 : ducked ? 0.36 : 0.92;
    this.epilogueNodes.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.16);
  }

  public stopEpilogueAmbience(): void {
    if (!this.epilogueNodes) return;
    const nodes = this.epilogueNodes;
    this.epilogueNodes = null;
    if (nodes.crackleTimer !== null) {
      window.clearInterval(nodes.crackleTimer);
    }
    const ctx = this.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      try {
        nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      } catch {
        // Ignore ramp error
      }
      window.setTimeout(() => {
        nodes.sources.forEach((s) => {
          try {
            s.stop();
            s.disconnect();
          } catch {
            // Ignore already-stopped nodes
          }
        });
        try {
          nodes.masterGain.disconnect();
        } catch {
          // Ignore disconnect error
        }
      }, 220);
    }
  }

  public playEpilogueCue(
    cue: 'lighter' | 'gravel_bike' | 'notebook_thud' | 'soldering_tap' | 'lamp_out'
  ): void {
    if (this.muted) return;
    switch (cue) {
      case 'lighter':
        // Metallic Zippo flick + brief warm flame whoosh
        this.tone(1840, 0.035, 'square', 0.045, 920);
        setTimeout(() => this.noiseBurst(0.11, 0.055, 1650), 55);
        break;
      case 'gravel_bike':
        // Gravel tire crunch + faint rusty bicycle hub click
        this.noiseBurst(0.32, 0.065, 1200);
        setTimeout(() => this.tone(680, 0.03, 'triangle', 0.035, 520), 140);
        setTimeout(() => this.noiseBurst(0.24, 0.05, 950), 210);
        break;
      case 'notebook_thud':
        // Heavy paper notebook slapping onto wooden table
        this.tone(118, 0.12, 'triangle', 0.085, 52);
        this.noiseBurst(0.09, 0.075, 540);
        break;
      case 'soldering_tap':
        // Crisp metallic tap of rusty soldering iron on wood
        this.tone(980, 0.045, 'triangle', 0.06, 620);
        setTimeout(() => this.tone(240, 0.06, 'sine', 0.05, 120), 15);
        break;
      case 'lamp_out':
        // Soft breath whoosh extinguishing the kerosene wick
        this.noiseBurst(0.38, 0.06, 860);
        this.tone(190, 0.28, 'sine', 0.03, 72);
        break;
    }
  }

  /** `loud`: 1 as she usually walks, less for feet set down with care. */
  public playStep(loud = 1) {
    this.tone(110, 0.045, 'triangle', 0.035 * loud, 62);
  }

  public playUiClick() {
    this.tone(540, 0.045, 'square', 0.04, 720);
  }

  public playDialogueBlip(speaker: string) {
    const map: Record<string, number> = {
      fagatka: 310,
      flager: 170,
      kondzio: 440,
      witek: 120,
      melci: 465,
      sasiad: 260,
      ghost88: 380,
      system: 620,
    };
    const freq = map[speaker] ?? 320;
    this.tone(freq, 0.035, speaker === 'witek' ? 'sawtooth' : 'triangle', 0.03);
  }

  public playBlik() {
    this.tone(660, 0.09, 'sine', 0.07);
    setTimeout(() => this.tone(990, 0.16, 'sine', 0.08), 80);
  }

  // ── In-engine cutscenes (cinematics.ts) ────────────────────────────────────────────────────
  /** The kevlar cable locking into the port at the back of the head. */
  public playCableClick() {
    this.tone(2400, 0.03, 'square', 0.06, 1400);
    setTimeout(() => this.tone(180, 0.09, 'triangle', 0.09, 60), 25);
    setTimeout(() => this.noiseBurst(0.08, 0.05, 3200), 30);
  }

  /** Service elevator: a long low rumble with two grinding jolts. */
  public playElevatorRumble() {
    this.tone(48, 2.4, 'sawtooth', 0.05, 38);
    this.noiseBurst(2.2, 0.045, 260);
    setTimeout(() => this.tone(96, 0.35, 'square', 0.04, 70), 120);
    setTimeout(() => this.noiseBurst(0.25, 0.08, 1400), 1300);
    setTimeout(() => this.tone(660, 0.22, 'sine', 0.035, 640), 2250);
  }

  /** Electric sparks from a fuse box or a ripped-out port. */
  public playSpark() {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.noiseBurst(0.05 + Math.random() * 0.05, 0.07, 4200), i * 55 + Math.random() * 30);
    }
    this.tone(3100, 0.06, 'square', 0.025, 900);
  }

  /** A monitor dying: the CRT whine falls and clicks off. */
  public playMonitorOff() {
    this.tone(15000 / 2, 0.5, 'sine', 0.02, 400);
    setTimeout(() => this.tone(90, 0.12, 'square', 0.05, 40), 420);
  }

  /** Hologram building up: a rising shimmer. */
  public playHoloMaterialize() {
    this.tone(220, 1.6, 'triangle', 0.045, 880);
    setTimeout(() => this.tone(330, 1.2, 'sine', 0.035, 1320), 200);
    setTimeout(() => this.noiseBurst(0.6, 0.025, 5200), 400);
  }

  public playGlitch() {
    this.tone(145, 0.12, 'sawtooth', 0.07, 48);
    setTimeout(() => this.tone(420, 0.08, 'square', 0.05, 90), 55);
  }

  public playFirewall() {
    this.tone(240, 0.18, 'triangle', 0.09, 680);
    setTimeout(() => this.tone(520, 0.12, 'sine', 0.06, 860), 40);
  }

  public playDeflect() {
    this.tone(720, 0.1, 'square', 0.07, 1180);
  }

  public playHit() {
    this.tone(125, 0.16, 'sawtooth', 0.1, 42);
    this.noiseBurst(0.14, 0.08, 600);
  }

  public playNodeCapture() {
    this.tone(440, 0.09, 'triangle', 0.07);
    setTimeout(() => this.tone(554, 0.09, 'triangle', 0.07), 70);
    setTimeout(() => this.tone(659, 0.18, 'sine', 0.08), 140);
  }

  // Raiden PC Engine arcade shmup sounds
  public playVulcanShot() {
    this.tone(760, 0.055, 'square', 0.032, 240);
  }

  public playLaserShot() {
    this.tone(1120, 0.07, 'sawtooth', 0.03, 460);
  }

  public playExplosion(big = false) {
    if (big) {
      this.tone(110, 0.36, 'sawtooth', 0.11, 28);
      this.noiseBurst(0.38, 0.14, 920);
      setTimeout(() => this.noiseBurst(0.24, 0.09, 520), 90);
    } else {
      this.tone(165, 0.16, 'sawtooth', 0.065, 48);
      this.noiseBurst(0.16, 0.075, 850);
    }
  }

  public playPowerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.08, 'square', 0.05), idx * 45);
    });
  }

  public playSmartBomb() {
    this.tone(200, 0.55, 'sawtooth', 0.12, 32);
    this.noiseBurst(0.55, 0.16, 1400);
    setTimeout(() => this.tone(440, 0.25, 'triangle', 0.08, 90), 80);
  }

  public playBossWarning() {
    [0, 260, 520].forEach((delay) => {
      setTimeout(() => {
        this.tone(420, 0.14, 'sawtooth', 0.075, 290);
      }, delay);
    });
  }

  public playStageClear() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.14, 'square', 0.06), idx * 80);
    });
  }

  public playVictory() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.22, 'triangle', 0.08), idx * 110);
    });
  }

  public playDiceRoll() {
    [220, 310, 270, 390].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.04, 'triangle', 0.045, f * 1.12), idx * 65);
    });
  }

  public playCheckSuccess() {
    this.tone(523.25, 0.09, 'triangle', 0.08);
    setTimeout(() => this.tone(659.25, 0.1, 'triangle', 0.08), 80);
    setTimeout(() => this.tone(783.99, 0.2, 'sine', 0.09), 160);
  }

  public playCheckFail() {
    this.tone(210, 0.14, 'sawtooth', 0.075, 130);
    setTimeout(() => this.tone(135, 0.22, 'sawtooth', 0.075, 82), 110);
  }

  public playLevelUp() {
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.18, 'triangle', 0.085), idx * 90);
    });
  }

  public playDefeat() {
    const notes = [311, 277, 220, 146];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.24, 'sawtooth', 0.07, n * 0.8), idx * 120);
    });
  }

  public playSlap() {
    this.noiseBurst(0.11, 0.16, 2600);
    this.tone(185, 0.12, 'triangle', 0.12, 48);
    setTimeout(() => {
      this.tone(880, 0.08, 'sawtooth', 0.055, 190);
    }, 65);
  }

  public playBioReset() {
    const chord = [293.66, 369.99, 440, 587.33];
    chord.forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.34, 'sine', 0.06), idx * 95);
    });
  }

  public playShock() {
    this.noiseBurst(0.14, 0.17, 3400);
    this.tone(920, 0.08, 'sawtooth', 0.09, 260);
    setTimeout(() => {
      this.tone(310, 0.16, 'square', 0.065, 225);
    }, 70);
  }

  private lastOrbBreak = 0;

  /** An orange ball shot down: a short soft tick, at most every 50 ms however many break. */
  public playOrbBreak() {
    const now = performance.now();
    if (now - this.lastOrbBreak < 50) return;
    this.lastOrbBreak = now;
    this.tone(1150, 0.06, 'triangle', 0.03, 420);
  }

  /** WITEK-OMEGA's mech planting a foot or landing: a low thud with a rumble of grit. */
  public playMechStomp() {
    this.tone(78, 0.32, 'sine', 0.16, 34);
    this.tone(150, 0.09, 'triangle', 0.08, 60);
    this.noiseBurst(0.22, 0.12, 520);
  }

  /** A piece of armour locking into place on the mech: short metallic clank. */
  public playMechClank() {
    this.tone(1460, 0.07, 'square', 0.035, 980);
    this.tone(410, 0.12, 'triangle', 0.06, 260);
    this.noiseBurst(0.05, 0.06, 4200);
  }

  /** An ordinary mech footstep: a soft thud with a faint metal tick (quieter than a stomp). */
  public playMechStep() {
    this.tone(66, 0.16, 'sine', 0.075, 40);
    this.noiseBurst(0.08, 0.035, 420);
    this.tone(640, 0.03, 'triangle', 0.012, 430);
  }

  /** Jets lighting up: a whoosh rising through a band-pass over a low thump. */
  public playJetIgnite() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.42;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(380, now);
    band.frequency.exponentialRampToValueAtTime(2600, now + dur * 0.7);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(band);
    band.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
    this.tone(92, 0.2, 'sine', 0.07, 48);
  }

  /**
   * The heavy cannon charging over `seconds`: a whine climbing through a narrowing band with a
   * quickening wobble, over a low throb that swells with it.
   */
  public playLaserCharge(seconds = 1.6) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.3, seconds);
    const end = now + dur;
    const whine = ctx.createOscillator();
    whine.type = 'sawtooth';
    whine.frequency.setValueAtTime(170, now);
    whine.frequency.exponentialRampToValueAtTime(1500, end);
    const wobble = ctx.createOscillator();
    wobble.frequency.setValueAtTime(7, now);
    wobble.frequency.linearRampToValueAtTime(30, end);
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.setValueAtTime(10, now);
    wobbleDepth.gain.linearRampToValueAtTime(70, end);
    wobble.connect(wobbleDepth);
    wobbleDepth.connect(whine.frequency);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 5;
    band.frequency.setValueAtTime(520, now);
    band.frequency.exponentialRampToValueAtTime(2800, end);
    const whineGain = ctx.createGain();
    whineGain.gain.setValueAtTime(0.0001, now);
    whineGain.gain.exponentialRampToValueAtTime(0.055, now + dur * 0.85);
    whineGain.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
    whine.connect(band);
    band.connect(whineGain);
    whineGain.connect(ctx.destination);

    const throb = ctx.createOscillator();
    throb.type = 'sine';
    throb.frequency.setValueAtTime(48, now);
    throb.frequency.exponentialRampToValueAtTime(96, end);
    const throbGain = ctx.createGain();
    throbGain.gain.setValueAtTime(0.0001, now);
    throbGain.gain.exponentialRampToValueAtTime(0.07, now + dur * 0.9);
    throbGain.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    throb.connect(throbGain);
    throbGain.connect(ctx.destination);

    for (const o of [whine, wobble, throb]) {
      o.start(now);
      o.stop(end + 0.12);
    }
  }

  /** The cannon's beam: a crack on firing, then a searing buzz held for `seconds`. */
  public playLaserBeam(seconds = 0.55) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const hold = Math.max(0.15, seconds);
    this.noiseBurst(0.2, 0.15, 6000);
    this.tone(2300, 0.14, 'square', 0.05, 640);
    this.tone(62, hold + 0.35, 'sawtooth', 0.1, 34);

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.075, now + 0.02);
    out.gain.setValueAtTime(0.075, now + hold);
    out.gain.exponentialRampToValueAtTime(0.0001, now + hold + 0.18);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(4200, now);
    low.frequency.exponentialRampToValueAtTime(900, now + hold + 0.18);
    low.connect(out);
    out.connect(ctx.destination);
    // two detuned saws beating against each other, with a fast tremolo for the crackle
    const tremolo = ctx.createOscillator();
    tremolo.frequency.setValueAtTime(38, now);
    const tremoloDepth = ctx.createGain();
    tremoloDepth.gain.setValueAtTime(0.35, now);
    const body = ctx.createGain();
    body.gain.setValueAtTime(0.65, now);
    tremolo.connect(tremoloDepth);
    tremoloDepth.connect(body.gain);
    body.connect(low);
    const oscs: OscillatorNode[] = [tremolo];
    for (const f of [182, 189, 364]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.82, now + hold + 0.18);
      o.connect(body);
      oscs.push(o);
    }
    for (const o of oscs) {
      o.start(now);
      o.stop(now + hold + 0.25);
    }
  }

  /** Energy tearing the battleship apart: a deep boom under a bright zap. */
  public playEnergySurge() {
    this.tone(48, 0.7, 'sine', 0.14, 26);
    this.tone(1900, 0.22, 'sawtooth', 0.04, 260);
    this.noiseBurst(0.5, 0.11, 2600);
  }

  /** A short electric crackle (the arcs tying the loose pieces to the core). */
  public playArcCrackle() {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => this.noiseBurst(0.025, 0.03, 3200 + Math.random() * 2600), i * 32);
    }
  }

  /** The assembled mech powering up: a rising hum. */
  public playPowerUp() {
    this.tone(110, 0.5, 'sawtooth', 0.045, 440);
    setTimeout(() => this.tone(220, 0.35, 'square', 0.025, 880), 120);
  }

  public playRadioChirp() {
    this.noiseBurst(0.06, 0.07, 1900);
    this.tone(1120, 0.05, 'sine', 0.045, 840);
  }

  public startPrologueAmbience(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    if (this.prologueNodes) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.85, now, 0.35);
    masterGain.connect(ctx.destination);

    // Filtered pink-ish noise for acid rain / vent hiss
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 3.2;
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1150, now);
    rainFilter.Q.setValueAtTime(0.65, now);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.095, now);

    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);

    // Deep cyberpunk sub-bass industrial drone
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'sawtooth';
    droneOsc.frequency.setValueAtTime(48, now);

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(135, now);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.045, now);

    droneOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(masterGain);

    rainSrc.start(now);
    droneOsc.start(now);

    this.prologueNodes = {
      masterGain,
      rainGain,
      droneGain,
      sources: [rainSrc, droneOsc],
    };
  }

  public setPrologueAmbiencePhase(phase: 'exterior' | 'corridor' | 'capsule'): void {
    if (!this.prologueNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (phase === 'exterior') {
      this.prologueNodes.rainGain.gain.setTargetAtTime(0.095, now, 0.35);
      this.prologueNodes.droneGain.gain.setTargetAtTime(0.045, now, 0.35);
    } else if (phase === 'corridor') {
      this.prologueNodes.rainGain.gain.setTargetAtTime(0.035, now, 0.35);
      this.prologueNodes.droneGain.gain.setTargetAtTime(0.06, now, 0.35);
    } else {
      this.prologueNodes.rainGain.gain.setTargetAtTime(0.014, now, 0.35);
      this.prologueNodes.droneGain.gain.setTargetAtTime(0.052, now, 0.35);
    }
  }

  public stopPrologueAmbience(): void {
    if (!this.prologueNodes) return;
    const nodes = this.prologueNodes;
    this.prologueNodes = null;
    const ctx = this.ctx;
    if (ctx) {
      const now = ctx.currentTime;
      try {
        nodes.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // ignore
      }
      window.setTimeout(() => {
        nodes.sources.forEach((s) => {
          try {
            s.stop();
            s.disconnect();
          } catch {
            // ignore
          }
        });
        try {
          nodes.masterGain.disconnect();
        } catch {
          // ignore
        }
      }, 240);
    }
  }

  public playEyeFlash(): void {
    // Sharp retinal implant ping + low sub-thud + electrical static crackle
    this.noiseBurst(0.18, 0.14, 3800);
    this.tone(1320, 0.22, 'sawtooth', 0.075, 420);
    this.tone(92, 0.38, 'sine', 0.14, 38);
    setTimeout(() => {
      this.tone(1760, 0.11, 'sine', 0.045, 980);
    }, 90);
  }
}

export const sound = new SoundEngine();
