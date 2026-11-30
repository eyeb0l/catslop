// Procedural Web Audio API synthesizer: adaptive Mediterranean music,
// fountain/breeze ambience, formant cat meows, purring, and tactile SFX.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.fountainGain = null;
    this.purrGain = null;
    this.purrLfo = null;

    this.musicVolume = 0.55;
    this.sfxVolume = 0.8;
    this.muted = false;
    this.unlocked = false;

    this.musicState = 'title'; // title | explore | stalk | zoomies | nap | festival
    this.stepTimer = 0;
    this.stepIndex = 0;
    this.birdTimer = 3.5;

    this.noiseBuffer = null;
  }

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Master dynamics compressor prevents clipping when pottery, bell, music & chorus layer
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.compressor);

      // Warm low-pass shelf on music bus so acoustic plucks stay mellow & pleasant on laptop speakers
      this.musicTone = this.ctx.createBiquadFilter();
      this.musicTone.type = 'lowpass';
      this.musicTone.frequency.value = 3800;
      this.musicTone.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.42;
      this.musicGain.connect(this.musicTone);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.72;
      this.sfxGain.connect(this.masterGain);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.sfxVolume * 0.24;
      this.ambienceGain.connect(this.masterGain);

      // Shared 2-second filtered noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.08) * 1.4));
      }

      this._startAmbience();
      this._startPurrNode();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch {
      // Quietly fail if Web Audio is unavailable
    }
  }

  _startAmbience() {
    if (!this.ctx || !this.noiseBuffer) return;
    // Warm sunlit breeze
    const breezeSrc = this.ctx.createBufferSource();
    breezeSrc.buffer = this.noiseBuffer;
    breezeSrc.loop = true;
    const breezeFilter = this.ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 420;
    breezeFilter.Q.value = 0.9;
    const breezeGain = this.ctx.createGain();
    breezeGain.gain.value = 0.16;
    breezeSrc.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(this.ambienceGain);
    breezeSrc.start();

    // Fountain trickle (volume dynamically updated by proximity to koi pond)
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = this.noiseBuffer;
    waterSrc.loop = true;
    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 1150;
    waterFilter.Q.value = 1.6;
    this.fountainGain = this.ctx.createGain();
    this.fountainGain.gain.value = 0.05;
    waterSrc.connect(waterFilter);
    waterFilter.connect(this.fountainGain);
    this.fountainGain.connect(this.ambienceGain);
    waterSrc.start();
  }

  _startPurrNode() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 140;

    const am = this.ctx.createGain();
    am.gain.value = 0.5;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.value = 0.45;
    lfo.connect(lfoDepth);
    lfoDepth.connect(am.gain);

    this.purrGain = this.ctx.createGain();
    this.purrGain.gain.value = 0;

    osc.connect(filt);
    filt.connect(am);
    am.connect(this.purrGain);
    this.purrGain.connect(this.sfxGain);
    osc.start();
    lfo.start();
    this.purrLfo = lfo;
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.75, this.ctx.currentTime, 0.05);
    }
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(this.sfxVolume * 0.28, this.ctx.currentTime, 0.05);
    }
  }

  setPurr(intensity) {
    if (!this.purrGain || !this.ctx) return;
    const target = Math.max(0, Math.min(1, intensity)) * 0.24;
    this.purrGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  setFountainProximity(proximity01) {
    if (!this.fountainGain || !this.ctx) return;
    const target = 0.03 + Math.max(0, Math.min(1, proximity01)) * 0.32;
    this.fountainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  setMusicState(state) {
    this.musicState = state;
  }

  update(dt, paused = false) {
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
    if (paused) {
      this.setPurr(0);
      return;
    }

    // Gentle occasional distant birdsong
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 4.5 + Math.random() * 6.5;
      if (this.sfxVolume > 0.05) this._playDistantBird();
    }

    // Adaptive Mediterranean acoustic sequencer
    if (this.musicVolume <= 0.01) return;
    const tempo =
      this.musicState === 'zoomies' ? 0.175 :
      this.musicState === 'festival' ? 0.19 :
      this.musicState === 'nap' ? 0.34 :
      this.musicState === 'stalk' ? 0.27 :
      this.musicState === 'title' ? 0.28 : 0.22;

    this.stepTimer += dt;
    if (this.stepTimer >= tempo) {
      this.stepTimer -= tempo;
      this._triggerMusicStep(this.stepIndex++);
    }
  }

  _midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _playPluck(midi, duration, volume, type = 'triangle', bright = 1800) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(this._midiToHz(midi), now);

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(bright, now);
    filt.frequency.exponentialRampToValueAtTime(340, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  _playShaker(volume = 0.05) {
    if (!this.ctx || !this.noiseBuffer || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 5200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicGain);
    src.start(now, Math.random() * 1.2, 0.05);
  }

  _triggerMusicStep(idx) {
    // 4-bar sunny Mediterranean progression: Fmaj7 -> G6 -> Em7 -> Am7 -> Dm7 -> G7 -> Cmaj7 -> C6
    const chords = [
      { bass: 53, notes: [60, 64, 69, 72] }, // Fmaj7
      { bass: 55, notes: [62, 67, 71, 76] }, // G6
      { bass: 52, notes: [59, 64, 67, 71] }, // Em7
      { bass: 57, notes: [60, 64, 69, 72] }, // Am7
      { bass: 50, notes: [57, 60, 65, 69] }, // Dm7
      { bass: 55, notes: [59, 62, 65, 71] }, // G7
      { bass: 48, notes: [60, 64, 67, 71] }, // Cmaj7
      { bass: 48, notes: [60, 64, 69, 72] }, // C6
    ];
    const bar = Math.floor(idx / 8) % chords.length;
    const beat = idx % 8;
    const chord = chords[bar];
    const st = this.musicState;

    if (st === 'nap') {
      if (beat === 0) {
        for (const n of chord.notes) {
          this._playPluck(n, 1.35, 0.075, 'sine', 900);
        }
      } else if (beat === 4) {
        this._playPluck(chord.notes[2] + 12, 0.9, 0.05, 'sine', 1100);
      }
      return;
    }

    if (st === 'stalk') {
      // Tip-toe sneaky pizzicato
      if (beat % 2 === 0) {
        const note = chord.bass + (beat === 4 ? 7 : 0);
        this._playPluck(note, 0.14, 0.16, 'triangle', 750);
      }
      if (beat === 6) {
        this._playPluck(chord.notes[1], 0.12, 0.09, 'triangle', 1200);
      }
      return;
    }

    // Bass on downbeat & syncopated offbeat
    if (beat === 0 || (st !== 'title' && beat === 5)) {
      this._playPluck(chord.bass, 0.42, 0.18, 'sine', 520);
    }

    // Nylon guitar arpeggio pattern
    const arpMap = [0, 1, 2, 3, 2, 1, 3, 2];
    const note = chord.notes[arpMap[beat]];
    if (st === 'title') {
      if (beat % 2 === 0 || beat === 5) {
        this._playPluck(note, 0.65, 0.11, 'triangle', 1450);
      }
    } else {
      this._playPluck(note, 0.45, 0.12, 'triangle', st === 'festival' ? 2400 : 1850);
    }

    // Bright playful marimba melody on explore/zoomies/festival
    if (st === 'explore' || st === 'zoomies' || st === 'festival') {
      const melodyPattern = [0, -1, 2, -1, 3, 2, -1, 1];
      const mIdx = melodyPattern[(beat + bar) % 8];
      if (mIdx >= 0 && (st !== 'explore' || (bar + beat) % 2 === 0)) {
        const top = chord.notes[mIdx] + 12;
        this._playPluck(top, 0.34, st === 'festival' ? 0.11 : 0.085, 'sine', 2600);
      }
    }

    // Light brushed shaker for zoomies & festival
    if ((st === 'zoomies' || st === 'festival') && beat % 2 === 1) {
      this._playShaker(0.05);
    }
  }

  _playDistantBird() {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const base = 2100 + Math.random() * 900;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.12;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.25), t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.095);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.ambienceGain);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  // Expressive warm formant-filtered cat meow!
  playMeow(style = 'normal', pitchMult = 1.0) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = style === 'chirp' ? 0.19 : style === 'startle' ? 0.24 : style === 'trill' ? 0.32 : 0.42;

    // Blend a warm triangle body with a mellow filtered sawtooth for organic vocal harmonics
    const oscBody = this.ctx.createOscillator();
    oscBody.type = 'triangle';
    const oscHarm = this.ctx.createOscillator();
    oscHarm.type = 'sawtooth';
    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.36;

    const baseF = (style === 'chirp' ? 540 : style === 'startle' ? 620 : 460) * pitchMult * (0.94 + Math.random() * 0.12);

    for (const osc of [oscBody, oscHarm]) {
      osc.frequency.setValueAtTime(baseF * 0.86, now);
      if (style === 'chirp') {
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, now + dur * 0.75);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.2, now + dur);
      } else if (style === 'startle') {
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.65, now + dur * 0.28);
        osc.frequency.exponentialRampToValueAtTime(baseF * 0.85, now + dur);
      } else {
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.36, now + dur * 0.36);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.12, now + dur * 0.68);
        osc.frequency.exponentialRampToValueAtTime(baseF * 0.78, now + dur);
      }
    }

    // Subtle trill vibrato
    const vib = this.ctx.createOscillator();
    vib.frequency.value = style === 'trill' ? 28 : 13;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = style === 'trill' ? 24 : 8;
    vib.connect(vibGain);
    vibGain.connect(oscBody.frequency);
    vibGain.connect(oscHarm.frequency);

    // Pre-formant warmth filter to remove raw sawtooth buzz
    const sourceBus = this.ctx.createBiquadFilter();
    sourceBus.type = 'lowpass';
    sourceBus.frequency.value = 2800;

    // Dual vowel formant filters ("m-ee-aa-oo-w")
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 3.6;
    f1.frequency.setValueAtTime(580, now);
    f1.frequency.exponentialRampToValueAtTime(1180, now + dur * 0.35);
    f1.frequency.exponentialRampToValueAtTime(490, now + dur);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 4.8;
    f2.frequency.setValueAtTime(1550, now);
    f2.frequency.exponentialRampToValueAtTime(2280, now + dur * 0.35);
    f2.frequency.exponentialRampToValueAtTime(1080, now + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.3, now + 0.05);
    env.gain.setValueAtTime(0.25, now + dur * 0.62);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    oscBody.connect(sourceBus);
    oscHarm.connect(harmGain);
    harmGain.connect(sourceBus);
    sourceBus.connect(f1);
    sourceBus.connect(f2);
    f1.connect(env);
    f2.connect(env);
    env.connect(this.sfxGain);

    // Soft breathy consonant attack puff
    if (this.noiseBuffer) {
      const puff = this.ctx.createBufferSource();
      puff.buffer = this.noiseBuffer;
      const pFilt = this.ctx.createBiquadFilter();
      pFilt.type = 'bandpass';
      pFilt.frequency.value = 2200;
      pFilt.Q.value = 1.8;
      const pGain = this.ctx.createGain();
      pGain.gain.setValueAtTime(0.045, now);
      pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      puff.connect(pFilt);
      pFilt.connect(pGain);
      pGain.connect(this.sfxGain);
      puff.start(now, Math.random() * 0.5, 0.08);
    }

    oscBody.start(now);
    oscHarm.start(now);
    vib.start(now);
    oscBody.stop(now + dur + 0.04);
    oscHarm.stop(now + dur + 0.04);
    vib.stop(now + dur + 0.04);
  }

  playStep(surface = 'stone', speed01 = 0.5) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = surface === 'wood' ? 175 : surface === 'roof' ? 260 : 210;
    osc.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.04);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04 + speed01 * 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playJump(superPounce = false) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(superPounce ? 260 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(superPounce ? 620 : 410, now + (superPounce ? 0.16 : 0.11));
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (superPounce ? 0.18 : 0.12));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playLand(intensity = 0.5) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1 + Math.min(1, intensity) * 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playSwat() {
    if (!this.unlocked || !this.ctx || !this.noiseBuffer || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, now);
    filt.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    filt.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.8, 0.12);
  }

  playBoing() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.3);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playCeramicBreak(combo = 1) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const mult = 1 + Math.min(8, combo - 1) * 0.08;

    // Resonant ceramic clinks
    const freqs = [1180, 1690, 2340];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.022;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * mult * (0.95 + Math.random() * 0.12), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });

    // Crisp shatter burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 2200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now, Math.random(), 0.18);
    }
  }

  playObjectBump() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playSplash() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(950, now);
      filt.frequency.exponentialRampToValueAtTime(350, now + 0.25);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now, Math.random() * 0.5, 0.3);
    }
    // Startled cat trill
    this.playMeow('startle', 1.15);
  }

  playSqueak() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(2600, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(1800, now + 0.11);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSardine(combo = 1) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const base = 72 + Math.min(8, combo);
    [0, 4, 7].forEach((semi, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this._midiToHz(base + semi), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playSunbeamChord(index = 0) {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const root = 60 + index * 2;
    [0, 4, 7, 11, 14].forEach((semi, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this._midiToHz(root + semi), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  playCaperComplete() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [64, 67, 72, 76, 79].forEach((m, i) => {
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this._midiToHz(m), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playBellTower() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Rich bronze bell overtones
    const partials = [
      { f: 220, a: 0.26, d: 3.2 },
      { f: 440, a: 0.18, d: 2.6 },
      { f: 523.25, a: 0.14, d: 2.2 },
      { f: 659.25, a: 0.12, d: 1.9 },
      { f: 880, a: 0.09, d: 1.4 },
      { f: 1188, a: 0.07, d: 0.9 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.a, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.d + 0.05);
    }
  }

  playUiClick() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playPurchase() {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this._midiToHz(m), t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }
}
