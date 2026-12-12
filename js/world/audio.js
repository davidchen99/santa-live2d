/**
 * Zero-Dependency Procedural Cozy Winter Audio Engine (Web Audio API)
 * - Soft Christmas Music Box melody (toggleable, respects browser autoplay policies)
 * - Interactive tactile SFX: snow footsteps, Santa pat chime, candy pop, tree twinkle,
 *   hearth crackle, wish windchime, gift fanfare, Polaroid camera shutter.
 */
export class CozyAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicEnabled = false;
    this.sfxEnabled = true;
    this._musicTimer = null;
    this._noteIndex = 0;

    // Gentle Christmas Music Box motif (MIDI notes: D5=74, G5=79, A5=81, B5=83, C6=84, etc.)
    // Soft lullaby arrangement inspired by We Wish You a Merry Christmas & Silent Night
    this._melody = [
      [74, 0.55], [79, 0.55], [79, 0.3], [81, 0.3], [79, 0.3], [78, 0.3], [76, 0.55], [76, 0.55],
      [76, 0.55], [81, 0.55], [81, 0.3], [83, 0.3], [81, 0.3], [79, 0.3], [78, 0.55], [74, 0.55],
      [74, 0.55], [83, 0.55], [83, 0.3], [84, 0.3], [83, 0.3], [81, 0.3], [79, 0.55], [76, 0.55],
      [74, 0.3],  [74, 0.3],  [76, 0.55], [81, 0.55], [78, 0.55], [79, 1.15],
      [0, 0.65],
      [79, 0.8],  [81, 0.35], [79, 0.55], [76, 1.1],
      [79, 0.8],  [81, 0.35], [79, 0.55], [76, 1.1],
      [86, 0.9],  [86, 0.45], [83, 1.1],
      [84, 0.9],  [84, 0.45], [79, 1.2],
      [0, 0.8],
    ];
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.48;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _playBell(freq, duration = 1.2, volume = 0.14, delay = 0) {
    if (!this._ensureCtx()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    overGain.gain.setValueAtTime(0.0001, now);
    overGain.gain.linearRampToValueAtTime(volume * 0.25, now + 0.01);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.45);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this._ensureCtx();
      this._scheduleNextNote();
    } else if (this._musicTimer) {
      clearTimeout(this._musicTimer);
      this._musicTimer = null;
    }
    return this.musicEnabled;
  }

  _scheduleNextNote() {
    if (!this.musicEnabled) return;
    const [midi, beats] = this._melody[this._noteIndex % this._melody.length];
    this._noteIndex++;
    if (midi > 0) {
      this._playBell(this._midiToFreq(midi), 1.35, 0.11);
      // Warm soft harmony octave/fifth below every 4th note
      if (this._noteIndex % 4 === 1) {
        this._playBell(this._midiToFreq(midi - 12), 1.6, 0.045, 0.02);
      }
    }
    this._musicTimer = setTimeout(() => this._scheduleNextNote(), beats * 520);
  }

  playFootstep() {
    if (!this.sfxEnabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.075);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.sin((i / bufLen) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200 + Math.random() * 500;
    filter.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.value = 0.08;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  playPat() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    this._playBell(587.33, 0.45, 0.12, 0);
    this._playBell(880.0, 0.6, 0.10, 0.07);
  }

  playCandyPop() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
    this._playBell(1046.5, 0.55, 0.11, 0.08);
  }

  playTreeTwinkle() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => this._playBell(f, 0.85, 0.11, idx * 0.065));
  }

  playHearthStoke() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const t = i / bufLen;
      const crackle = Math.random() < 0.025 ? (Math.random() * 2 - 1) * 1.6 : (Math.random() * 2 - 1) * 0.25;
      data[i] = crackle * Math.sin(t * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    this._playBell(392.0, 0.7, 0.08, 0.04);
  }

  playGiftOpen() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, idx) => {
      this._playBell(f, 1.25, 0.13, idx * 0.075);
    });
  }

  playShutter() {
    if (!this.sfxEnabled || !this._ensureCtx()) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.09);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 0.22;
    src.connect(g);
    g.connect(this.master);
    src.start(now);
    this._playBell(1174.66, 0.35, 0.08, 0.05);
  }
}
