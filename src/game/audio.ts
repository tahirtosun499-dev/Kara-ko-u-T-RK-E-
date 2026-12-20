// Procedural Web Audio Horror Soundtrack & Spatial SFX Engine
// 100% zero-dependency: dark evolving 4-act music, haunted music box/piano,
// cello/choir drones, dynamic proximity heartbeat, chase ostinato, and stereo stingers.

const PHRYGIAN_NOTES = [
  110.0, // A2
  116.54, // Bb2
  130.81, // C3
  146.83, // D3
  164.81, // E3
  174.61, // F3
  220.0, // A3
  233.08, // Bb3
  261.63, // C4
  293.66, // D4
  311.13, // Eb4 (dissonant tritone!)
  329.63, // E4
];

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private chaseGain: GainNode | null = null;
  private chaseFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicVolume = 0.65;
  private sfxVolume = 0.78;
  private started = false;
  private activeAct: 1 | 2 | 3 | 4 | 5 = 1;
  private dangerLevel = 0;
  private isChased = false;
  private isHiding = false;
  private silenceDrop = false;

  private motifTimer = 0;
  private padTimer = 0;
  private ambientCueTimer = 14;
  private heartbeatTimer = 0;
  private chaseStepTimer = 0;
  private chaseStepIndex = 0;
  private breathTimer = 0;

  public start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.9;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const musicGain = ctx.createGain();
    musicGain.gain.value = this.musicVolume;
    musicGain.connect(masterGain);
    this.musicGain = musicGain;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this.sfxVolume;
    sfxGain.connect(masterGain);
    this.sfxGain = sfxGain;

    // Generate reusable white/pink-ish noise buffer
    const bufLen = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.0;
    }
    this.noiseBuffer = buffer;

    // Continuous dark sub-bass drone bed
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 140;
    droneFilter.Q.value = 3.2;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    droneFilter.connect(droneGain);
    droneGain.connect(musicGain);

    const droneFreqs = [41.2, 41.7, 61.74, 82.41]; // Detuned E1 / B1 / E2 dread chord
    for (const f of droneFreqs) {
      const osc = ctx.createOscillator();
      osc.type = f < 50 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.connect(droneFilter);
      osc.start();
    }

    // Slow eerie air/pipe hiss bed
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = buffer;
    airSrc.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 280;
    airFilter.Q.value = 1.6;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.14;
    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(musicGain);
    airSrc.start();

    // Chase layer (industrial bowed string / low rumble that swells smoothly)
    const chaseFilter = ctx.createBiquadFilter();
    chaseFilter.type = 'lowpass';
    chaseFilter.frequency.value = 320;
    chaseFilter.Q.value = 4.5;
    const chaseGain = ctx.createGain();
    chaseGain.gain.value = 0.001;
    chaseFilter.connect(chaseGain);
    chaseGain.connect(musicGain);

    const chaseOscA = ctx.createOscillator();
    chaseOscA.type = 'sawtooth';
    chaseOscA.frequency.value = 55;
    const chaseOscB = ctx.createOscillator();
    chaseOscB.type = 'sawtooth';
    chaseOscB.frequency.value = 58.27; // Dissonant minor 2nd beating!
    chaseOscA.connect(chaseFilter);
    chaseOscB.connect(chaseFilter);
    chaseOscA.start();
    chaseOscB.start();

    this.droneFilter = droneFilter;
    this.droneGain = droneGain;
    this.chaseGain = chaseGain;
    this.chaseFilter = chaseFilter;
    this.started = true;
  }

  public setVolumes(music: number, sfx: number, muted: boolean): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.muted = muted;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : 0.9, now, 0.08);
    this.musicGain?.gain.setTargetAtTime(this.musicVolume, now, 0.08);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVolume, now, 0.08);
  }

  public setState(act: 1 | 2 | 3 | 4 | 5, dangerLevel: number, isChased: boolean, isHiding: boolean): void {
    this.activeAct = act;
    this.dangerLevel = Math.max(0, Math.min(1, dangerLevel));
    this.isChased = isChased;
    this.isHiding = isHiding;
  }

  public setSilenceDrop(active: boolean): void {
    this.silenceDrop = active;
  }

  public update(dt: number, elapsed: number, isPausedOrTitle: boolean): void {
    if (!this.started || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Breathing filter modulation on the sub-bass drone
    const baseCutoff = isPausedOrTitle ? 120 : 120 + this.activeAct * 32 + this.dangerLevel * 220;
    const wobble = Math.sin(elapsed * 0.22) * 35 + Math.cos(elapsed * 0.09) * 20;
    this.droneFilter?.frequency.setTargetAtTime(Math.max(85, baseCutoff + wobble), now, 0.25);

    const targetDroneGain = isPausedOrTitle
      ? 0.16
      : this.silenceDrop && !this.isChased
        ? 0.004
        : 0.2 + this.activeAct * 0.025 + this.dangerLevel * 0.08;
    this.droneGain?.gain.setTargetAtTime(targetDroneGain, now, this.silenceDrop ? 0.45 : 0.3);

    // Chase swelling bowed dissonance
    const targetChase =
      isPausedOrTitle || (this.silenceDrop && !this.isChased)
        ? 0.001
        : this.isChased
          ? 0.22
          : this.dangerLevel > 0.45
            ? (this.dangerLevel - 0.45) * 0.18
            : 0.001;
    this.chaseGain?.gain.setTargetAtTime(targetChase, now, 0.2);
    this.chaseFilter?.frequency.setTargetAtTime(this.isChased ? 920 : 280 + this.dangerLevel * 380, now, 0.15);

    // Haunted music-box / out-of-tune piano motif (suppressed during dead-silence traps)
    this.motifTimer -= dt;
    if (this.motifTimer <= 0) {
      if (!this.silenceDrop || this.isChased || isPausedOrTitle) {
        this.playHauntedMotif();
      }
      const actSpacing = Math.max(2.1, 6.2 - this.activeAct * 0.75);
      this.motifTimer = isPausedOrTitle ? 5.5 + Math.random() * 3.0 : actSpacing + Math.random() * 3.8;
    }

    // Swelling dissonant cello/choir pad chord
    this.padTimer -= dt;
    if (this.padTimer <= 0) {
      if (!this.silenceDrop || this.isChased || isPausedOrTitle) {
        this.playDissonantPad();
      }
      this.padTimer = 7.5 + Math.random() * 4.5;
    }

    if (isPausedOrTitle) return;

    // Distant stereo horror soundscape cues (knocks, pipe clangs, wind sweeps)
    this.ambientCueTimer -= dt;
    if (this.ambientCueTimer <= 0) {
      this.playRandomDistantCue();
      this.ambientCueTimer = Math.max(12, 26 - this.activeAct * 2.5) + Math.random() * 14;
    }

    // Dynamic proximity heartbeat
    if (this.dangerLevel > 0.16 || this.isChased) {
      this.heartbeatTimer -= dt;
      const bpm = this.isChased ? 148 : 66 + this.dangerLevel * 68;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeat(this.isChased ? 0.85 : Math.min(0.8, 0.22 + this.dangerLevel * 0.6));
        this.heartbeatTimer = 60 / bpm;
      }
    }

    // Chase metallic rhythmic pulse
    if (this.isChased || (this.activeAct >= 4 && this.dangerLevel > 0.35)) {
      this.chaseStepTimer -= dt;
      if (this.chaseStepTimer <= 0) {
        this.playChasePulse(this.chaseStepIndex % 4);
        this.chaseStepIndex++;
        this.chaseStepTimer = this.isChased ? 0.23 : 0.36;
      }
    }

    // Nervous breath while hiding close to the stalker
    if (this.isHiding && this.dangerLevel > 0.35) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.playBreath(0.28 + this.dangerLevel * 0.25);
        this.breathTimer = 1.9 + Math.random() * 0.6;
      }
    }
  }

  private playHauntedMotif(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const noteCount = this.activeAct >= 3 ? 3 : Math.random() > 0.45 ? 2 : 1;

    for (let i = 0; i < noteCount; i++) {
      const start = now + i * (0.42 + Math.random() * 0.55);
      const baseFreq = PHRYGIAN_NOTES[Math.floor(Math.random() * PHRYGIAN_NOTES.length)];
      // Slight haunting detune like an old warbly piano/music box
      const detune = (Math.random() - 0.5) * 28;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.detune.setValueAtTime(detune, start);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(baseFreq * 2.008, start);
      overtone.detune.setValueAtTime(-detune * 0.7, start);

      const g = this.ctx.createGain();
      const vol = 0.08 + this.activeAct * 0.014;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 2.8 + Math.random() * 1.4);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, start);
      filter.frequency.exponentialRampToValueAtTime(340, start + 2.6);

      const pan = this.ctx.createStereoPanner();
      pan.pan.value = (Math.random() - 0.5) * 1.1;

      osc.connect(filter);
      overtone.connect(filter);
      filter.connect(g);
      g.connect(pan);
      pan.connect(this.musicGain);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 4.4);
      overtone.stop(start + 4.4);
    }
  }

  private playDissonantPad(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const root = Math.random() > 0.5 ? 110 : 82.41;
    const ratios = this.activeAct >= 3 ? [1, 1.0595, 1.4142] : [1, 1.1892, 1.4983]; // minor 2nd + tritone in later acts!

    for (const r of ratios) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(root * r, now);
      osc.detune.setValueAtTime((Math.random() - 0.5) * 14, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220 + this.activeAct * 75, now);
      filter.Q.value = 2.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.04 + this.activeAct * 0.01, now + 2.4);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 7.2);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 7.4);
    }
  }

  private playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const thump = (time: number, freq: number, vol: number) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(28, time + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(time);
      osc.stop(time + 0.2);
    };
    thump(now, 72, 0.34 * intensity);
    thump(now + 0.17, 60, 0.22 * intensity);
  }

  private playChasePulse(step: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = step === 0 ? 'lowpass' : 'bandpass';
    filter.frequency.value = step === 0 ? 150 : step === 2 ? 420 : 280;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(step === 0 ? 0.24 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    src.stop(now + 0.14);
  }

  private playRandomDistantCue(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.45);
    pan.connect(this.sfxGain);

    const roll = Math.random();
    if (roll < 0.35) {
      // Distant metallic slam / pipe bang
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      src.connect(filter);
      filter.connect(g);
      g.connect(pan);
      src.start(now);
      src.stop(now + 1.2);
    } else if (roll < 0.7) {
      // Soft eerie double-knock
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.22;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(118 - i * 16, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(pan);
        osc.start(t);
        osc.stop(t + 0.12);
      }
    } else {
      // Whispering wind sweep
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(1250, now + 1.2);
      filter.frequency.exponentialRampToValueAtTime(260, now + 2.4);
      filter.Q.value = 5.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
      src.connect(filter);
      filter.connect(g);
      g.connect(pan);
      src.start(now);
      src.stop(now + 2.6);
    }
  }

  public playFootstep(surface: 'concrete' | 'wood' | 'morgue', intensity: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      surface === 'wood' ? 310 + Math.random() * 80 : surface === 'morgue' ? 1180 + Math.random() * 260 : 520 + Math.random() * 140;
    filter.Q.value = surface === 'morgue' ? 3.2 : 1.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.32, 0.14 * intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, 0.12);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playDoorCreak(locked = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (locked) {
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, t);
        osc.frequency.exponentialRampToValueAtTime(65, t + 0.07);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.09);
      }
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.35);
    osc.frequency.linearRampToValueAtTime(240, now + 0.65);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 7.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public playLockerToggle(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPickup(kind: 'item' | 'major' | 'note'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'major' ? [220, 329.63, 440, 523.25] : kind === 'note' ? [349.23, 440] : [293.66, 440];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(kind === 'major' ? 0.15 : 0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'major' ? 1.1 : 0.45));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  public playPowerUp(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(42, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 1.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 1.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 2.5);
  }

  public playSpottedStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs = [146.83, 155.56, 311.13, 622.25];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 1.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095 - i * 0.015, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.35);
    });
  }

  public playJumpscare(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    //Piercing discordant scream chord + noise blast
    const freqs = [220, 233.08, 466.16, 659.25, 932.33, 1244.5];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 1.15);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.25);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.0);
  }

  public playUnexpectedScare(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Sharp sudden shriek + sub slam for unexpected phantom jumpscares
    const freqs = [311.13, 329.63, 622.25, 1108.73];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.55);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.66);
    }
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.45, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.48);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.42);
  }

  public playLockerBang(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.16;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 180 + i * 40;
      filter.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.16);
    }
  }

  public playWhisperStatic(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.65);
    filter.Q.value = 3.2;

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() > 0.5 ? 0.78 : -0.78;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    src.connect(filter);
    filter.connect(g);
    g.connect(pan);
    pan.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.76);
  }

  public playDistantDoorSlam(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(32, now + 0.36);

    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.46, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.46);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.55);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.4;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.34, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    src.connect(filter);
    filter.connect(ng);
    ng.connect(pan);
    pan.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.62);
  }

  public playEndingAdrenalineRiser(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.droneGain?.gain.setTargetAtTime(0.0001, now, 0.12);
    this.chaseGain?.gain.setTargetAtTime(0.0001, now, 0.08);
    // Soft airy sunlit meadow breeze transitioning into an unbearable adrenaline riser, cutting dead at 5.2s
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    const wf = this.ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(620, now);
    wf.frequency.exponentialRampToValueAtTime(2100, now + 5.1);
    wf.Q.value = 1.6;
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.14, now + 0.9);
    wg.gain.linearRampToValueAtTime(0.28, now + 5.05);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 5.25);
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(this.sfxGain);
    wind.start(now);
    wind.stop(now + 5.3);

    // Rising dissonant adrenaline drone that snaps to silence right before the head turn
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(52, now);
    oscA.frequency.exponentialRampToValueAtTime(196, now + 5.15);
    oscB.frequency.setValueAtTime(55.1, now);
    oscB.frequency.exponentialRampToValueAtTime(207.6, now + 5.15);
    const rf = this.ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.setValueAtTime(180, now);
    rf.frequency.exponentialRampToValueAtTime(2400, now + 5.1);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.03, now + 1.4);
    rg.gain.exponentialRampToValueAtTime(0.32, now + 5.12);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
    oscA.connect(rf);
    oscB.connect(rf);
    rf.connect(rg);
    rg.connect(this.sfxGain);
    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 5.24);
    oscB.stop(now + 5.24);

    // Accelerating heartbeat pulses building panic before absolute silence
    const beats = [1.4, 2.25, 2.95, 3.55, 4.05, 4.46, 4.78, 5.02];
    beats.forEach((offset, idx) => {
      const intensity = 0.25 + (idx / beats.length) * 0.65;
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76 + idx * 4, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 0.14);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.38 * intensity, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playEndingMicroTwitch(intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100 + Math.random() * 1400;
    f.Q.value = 2.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.075);

    const punch = this.ctx.createOscillator();
    punch.type = 'square';
    punch.frequency.setValueAtTime(95 + Math.random() * 45, now);
    punch.frequency.exponentialRampToValueAtTime(32, now + 0.07);
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(0.18 * intensity, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    punch.connect(pg);
    pg.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + 0.085);
  }

  public playEndingHeadSnap(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Violent millisecond crack + sub slam cut cleanly to black silence
    const freqs = [220, 311.13, 622.25, 1396.91];
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.25, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.34);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.58, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.38);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.48, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playVictoryChord(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const chord = [146.83, 220.0, 293.66, 369.99, 440.0]; // Warm D major resolution
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, t + 4.8);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 5.0);
    });
  }

  private playBreath(vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol * 0.18, now + 0.32);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.9);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
