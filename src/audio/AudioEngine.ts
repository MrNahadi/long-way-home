import { PLAYLIST, SECRET_RADIO, Track } from '../data/playlist';
import { FARID_LETTER } from '../data/letter';

export type AudioSourceMode = 'playlist' | 'radio';

/**
 * Full Web Audio engine:
 * - Synthesizes lush rainy-car ambience (rain on roof, muffled road hum, wiper swish)
 * - Plays the real songs from public/audio/ when present
 * - Gracefully falls back to custom warm neo-soul Rhodes synth chords per track if MP3s are not added yet
 * - Applies authentic vintage car-radio bandpass EQ + subtle static on 98.4 FM
 * - Exposes live AnalyserNode bass/mid/spectrum data to drive Three.js cabin lighting & UI visualizers
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  // Rain ambience
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;

  // Music / Radio bus
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private radioEqLow: BiquadFilterNode | null = null;
  private radioEqHigh: BiquadFilterNode | null = null;
  private radioStaticGain: GainNode | null = null;

  // HTMLAudio elements
  private trackAudio: HTMLAudioElement | null = null;
  private trackSourceNode: MediaElementAudioSourceNode | null = null;
  private trackGain: GainNode | null = null;
  private radioAudio: HTMLAudioElement | null = null;
  private radioSourceNode: MediaElementAudioSourceNode | null = null;
  private letterAudio: HTMLAudioElement | null = null;
  private letterSourceNode: MediaElementAudioSourceNode | null = null;
  private letterGain: GainNode | null = null;

  // Procedural fallback synth state
  private synthTimer: number | null = null;
  private synthChordIndex = 0;
  private usingSynthFallback = false;
  private synthFrom = 0;

  // State
  private initialized = false;
  private muted = false;
  private playing = false;
  private mode: AudioSourceMode = 'playlist';
  private trackIndex = 0;
  private letterPlaying = false;
  private letterHasFile = false;
  private radioHasFile = false;
  private trackFileStatus: Record<string, boolean> = {};

  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  public async initAndStart(): Promise<void> {
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.setupRainAmbience();
      this.setupMusicBus();
      this.setupLetterAudio();

      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    await this.selectTrack(0, true);
  }

  private setupRainAmbience() {
    if (!this.ctx || !this.masterGain) return;

    // 4-second looping pink/brown rain noise buffer
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
        // Subtle random raindrop patter ticks
        const dropTick = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.16 : 0;
        data[i] = pink + dropTick;
      }
    }

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1350;
    this.rainFilter.Q.value = 0.7;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.28;

    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Subtle warm interior cabin tire hum (low drone)
    const humOsc = this.ctx.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 62;
    const humGain = this.ctx.createGain();
    humGain.gain.value = 0.025;
    humOsc.connect(humGain);
    humGain.connect(this.rainGain);
    humOsc.start();
  }

  private setupMusicBus() {
    if (!this.ctx || !this.masterGain) return;

    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 18000;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.72;

    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.masterGain);

    // Vintage FM radio EQ chain (320Hz - 3.4kHz)
    this.radioEqLow = this.ctx.createBiquadFilter();
    this.radioEqLow.type = 'highpass';
    this.radioEqLow.frequency.value = 320;

    this.radioEqHigh = this.ctx.createBiquadFilter();
    this.radioEqHigh.type = 'lowpass';
    this.radioEqHigh.frequency.value = 3400;

    this.radioEqLow.connect(this.radioEqHigh);
    this.radioEqHigh.connect(this.musicGain);

    // Subtle FM static hiss generator (silent until 98.4 FM is tuned)
    const staticBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const sData = staticBuf.getChannelData(0);
    for (let i = 0; i < sData.length; i++) {
      sData[i] = (Math.random() * 2 - 1) * 0.06;
    }
    const staticSrc = this.ctx.createBufferSource();
    staticSrc.buffer = staticBuf;
    staticSrc.loop = true;

    this.radioStaticGain = this.ctx.createGain();
    this.radioStaticGain.gain.value = 0;
    staticSrc.connect(this.radioStaticGain);
    this.radioStaticGain.connect(this.radioEqLow);
    staticSrc.start();

    // HTMLAudio for playlist
    this.trackAudio = new Audio();
    this.trackAudio.crossOrigin = 'anonymous';
    this.trackAudio.addEventListener('ended', () => { if (this.mode === 'playlist') this.nextTrack(); });
    this.trackSourceNode = this.ctx.createMediaElementSource(this.trackAudio);
    this.trackGain = this.ctx.createGain();
    this.trackSourceNode.connect(this.trackGain).connect(this.musicFilter);

    // HTMLAudio for 98.4 FM voice clip
    this.radioAudio = new Audio();
    this.radioAudio.crossOrigin = 'anonymous';
    this.radioAudio.loop = true;
    this.radioSourceNode = this.ctx.createMediaElementSource(this.radioAudio);
    this.radioSourceNode.connect(this.radioEqLow);
  }

  private setupLetterAudio() {
    if (!this.ctx || !this.masterGain) return;
    this.letterAudio = new Audio();
    this.letterAudio.crossOrigin = 'anonymous';
    this.letterAudio.preload = 'none';
    this.letterAudio.src = FARID_LETTER.audioSrc;

    this.letterGain = this.ctx.createGain();
    this.letterGain.gain.value = 0.95;

    this.letterSourceNode = this.ctx.createMediaElementSource(this.letterAudio);
    this.letterSourceNode.connect(this.letterGain);
    this.letterGain.connect(this.masterGain);

    this.letterAudio.addEventListener('ended', () => {
      if (this.letterAudio) this.letterAudio.currentTime = 0;
      this.letterPlaying = false;
      this.duckMusic(false);
      this.emit();
    });
  }

  /** Trigger a soft wiper swish when the windshield wiper sweeps */
  public playWiperSwish() {
    if (!this.ctx || !this.rainGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.22);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.sin((i / bufLen) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.05;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.2);
    bp.Q.value = 2.2;

    const g = this.ctx.createGain();
    g.gain.value = 0.28;

    src.connect(bp);
    bp.connect(g);
    g.connect(this.rainGain);
    src.start(now);
  }

  /** Small physical foley: paper, latch, seal, chime, door. Synthesised so nothing has to download. */
  public foley(kind: 'paper' | 'latch' | 'crack' | 'chime' | 'thud' | 'glass') {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const c = this.ctx, now = c.currentTime, out = c.createGain(); out.connect(this.masterGain);
    const noise = (len: number, f: number, q: number, g: number, env: (t: number) => number, type: BiquadFilterType = 'bandpass') => { const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * env(i / n); const s = c.createBufferSource(); s.buffer = b; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const v = c.createGain(); v.gain.value = g; s.connect(fl).connect(v).connect(out); s.start(now); };
    const tone = (f: number, g: number, len: number, at = 0) => { const o = c.createOscillator(), v = c.createGain(); o.frequency.value = f; v.gain.setValueAtTime(0.0001, now + at); v.gain.exponentialRampToValueAtTime(g, now + at + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, now + at + len); o.connect(v).connect(out); o.start(now + at); o.stop(now + at + len + 0.05); };
    if (kind === 'paper') noise(0.42, 3200, 0.6, 0.16, (t) => Math.sin(t * Math.PI) * (0.4 + 0.6 * Math.abs(Math.sin(t * 38))));
    if (kind === 'glass') noise(0.10, 1500, 7, 0.05, (t) => Math.sin(t * Math.PI));
    if (kind === 'latch') { noise(0.05, 1900, 2, 0.35, (t) => Math.exp(-t * 9)); tone(170, 0.10, 0.12); }
    if (kind === 'crack') { noise(0.09, 2600, 1.4, 0.6, (t) => Math.exp(-t * 14)); noise(0.25, 900, 1, 0.12, (t) => Math.exp(-t * 6)); }
    if (kind === 'thud') { noise(0.32, 170, 0.8, 0.9, (t) => Math.exp(-t * 8), 'lowpass'); tone(64, 0.25, 0.28); }
    if (kind === 'chime') { tone(659.25, 0.05, 1.4); tone(987.77, 0.04, 1.8, 0.11); }
  }

  /** Play brief tuning static chirp when switching tracks or FM */
  public playTuningClick() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  private stopSynthFallback() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.usingSynthFallback = false;
  }

  private startSynthFallback(track: Track) {
    this.stopSynthFallback();
    if (!this.ctx || !this.musicFilter) return;

    this.usingSynthFallback = true;
    this.synthFrom = this.ctx.currentTime;
    this.synthChordIndex = 0;

    const playChord = () => {
      if (!this.ctx || !this.musicFilter || !this.playing || this.mode !== 'playlist') return;
      const chord = track.chords[this.synthChordIndex % track.chords.length];
      this.synthChordIndex++;
      const now = this.ctx.currentTime;
      const beatDur = (60 / track.bpm) * 4;

      // Soft warm Rhodes electric piano chord + sub bass root
      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.musicFilter) return;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        osc.type = 'sine';
        overtone.type = 'triangle';
        // Subtle detune warmth
        osc.frequency.value = freq;
        overtone.frequency.value = freq * 2;

        const g = this.ctx.createGain();
        const overGain = this.ctx.createGain();
        const stagger = idx * 0.045;

        g.gain.setValueAtTime(0.0001, now + stagger);
        g.gain.linearRampToValueAtTime(0.075, now + stagger + 0.06);
        g.gain.exponentialRampToValueAtTime(0.018, now + stagger + beatDur * 0.72);
        g.gain.exponentialRampToValueAtTime(0.0001, now + stagger + beatDur + 0.4);

        overGain.gain.setValueAtTime(0.0001, now + stagger);
        overGain.gain.linearRampToValueAtTime(0.016, now + stagger + 0.04);
        overGain.gain.exponentialRampToValueAtTime(0.0001, now + stagger + 0.7);

        osc.connect(g);
        overtone.connect(overGain);
        overGain.connect(g);
        g.connect(this.musicFilter);

        osc.start(now + stagger);
        overtone.start(now + stagger);
        osc.stop(now + stagger + beatDur + 0.5);
        overtone.stop(now + stagger + 0.8);
      });

      // Warm sub root pulse
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = chord[0] * 0.5;
      const subG = this.ctx.createGain();
      subG.gain.setValueAtTime(0.0001, now);
      subG.gain.linearRampToValueAtTime(0.11, now + 0.12);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + beatDur);
      sub.connect(subG);
      subG.connect(this.musicFilter);
      sub.start(now);
      sub.stop(now + beatDur + 0.1);
    };

    playChord();
    const intervalMs = Math.round((60 / track.bpm) * 4 * 1000);
    this.synthTimer = window.setInterval(playChord, intervalMs);
  }

  public async checkAudioFileExists(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const contentType = res.headers.get('content-type') || '';
      return res.ok && (contentType.includes('audio') || contentType.includes('octet-stream'));
    } catch {
      return false;
    }
  }

  /** Know before the first tap whether the first song is there, so play() stays inside the tap. */
  public async probe(): Promise<void> {
    const t = PLAYLIST[0]; this.trackFileStatus[t.id] = await this.checkAudioFileExists(t.src);
  }

  public async selectTrack(index: number, autoPlay = true): Promise<void> {
    const safeIdx = ((index % PLAYLIST.length) + PLAYLIST.length) % PLAYLIST.length;
    this.trackIndex = safeIdx;
    this.mode = 'playlist';
    this.playTuningClick();

    // Silence radio
    if (this.radioAudio) this.radioAudio.pause();
    if (this.radioStaticGain && this.ctx) {
      this.radioStaticGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }

    const track = PLAYLIST[safeIdx];
    this.playing = autoPlay;

    if (this.trackFileStatus[track.id] === undefined) {
      this.trackFileStatus[track.id] = await this.checkAudioFileExists(track.src);
    }

    const hasFile = this.trackFileStatus[track.id];
    if (hasFile && this.trackAudio) {
      this.stopSynthFallback();
      this.trackAudio.src = track.src;
      if (this.trackGain) this.trackGain.gain.value = track.gain;
      if (autoPlay) {
        try {
          await this.trackAudio.play();
        } catch {
          this.startSynthFallback(track);
        }
      }
    } else {
      if (this.trackAudio) this.trackAudio.pause();
      if (autoPlay) {
        this.startSynthFallback(track);
      } else {
        this.stopSynthFallback();
      }
    }

    this.emit();
  }

  public async tuneSecretRadio(): Promise<void> {
    this.mode = 'radio';
    this.playing = true;
    this.playTuningClick();
    this.stopSynthFallback();
    if (this.trackAudio) this.trackAudio.pause();
    // Emit immediately so UI tab highlight switches without waiting for HEAD probe
    this.emit();

    if (this.radioStaticGain && this.ctx) {
      this.radioStaticGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.08);
    }

    this.radioHasFile = await this.checkAudioFileExists(SECRET_RADIO.src);
    if (this.radioHasFile && this.radioAudio) {
      this.radioAudio.src = SECRET_RADIO.src;
      try {
        await this.radioAudio.play();
      } catch {
        // Fallback: static + subtitle mode
      }
    }
    this.emit();
  }

  /** Where we are in the song. The generated music has no real position, so it keeps its own clock. */
  public position(): { pos: number; dur: number } {
    const label = PLAYLIST[this.trackIndex].durationLabel.split(':'), want = +label[0] * 60 + +label[1], a = this.trackAudio;
    if (this.usingSynthFallback || !a || !this.trackFileStatus[PLAYLIST[this.trackIndex].id]) return { pos: this.ctx && this.playing ? (this.ctx.currentTime - this.synthFrom) % want : 0, dur: want };
    return { pos: a.currentTime, dur: Number.isFinite(a.duration) ? a.duration : want };
  }

  public seek(sec: number) {
    if (this.mode !== 'playlist') return; if (this.usingSynthFallback) { if (this.ctx) this.synthFrom = this.ctx.currentTime - sec; return; }
    if (this.trackAudio && Number.isFinite(this.trackAudio.duration)) this.trackAudio.currentTime = Math.max(0, Math.min(sec, this.trackAudio.duration - 0.5));
  }

  public togglePlay(): void {
    if (this.mode === 'radio') {
      if (this.playing) {
        this.playing = false;
        this.radioAudio?.pause();
        if (this.radioStaticGain && this.ctx) {
          this.radioStaticGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        }
      } else {
        void this.tuneSecretRadio();
      }
      this.emit();
      return;
    }

    const track = PLAYLIST[this.trackIndex];
    if (this.playing) {
      this.playing = false;
      this.trackAudio?.pause();
      this.stopSynthFallback();
    } else {
      this.playing = true;
      if (this.trackFileStatus[track.id] && this.trackAudio) {
        void this.trackAudio.play();
      } else {
        this.startSynthFallback(track);
      }
    }
    this.emit();
  }

  public nextTrack() {
    void this.selectTrack(this.trackIndex + 1, true);
  }

  public prevTrack() {
    void this.selectTrack(this.trackIndex - 1, true);
  }

  public toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  /** Warmly filter & swell audio during the "Hold hands" moment */
  public setIntimacyWarmth(active: boolean) {
    if (!this.ctx || !this.musicFilter || !this.rainFilter || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicFilter.frequency.setTargetAtTime(active ? 2200 : 18000, now, 0.45);
    this.rainFilter.frequency.setTargetAtTime(active ? 680 : 1350, now, 0.45);
    this.musicGain.gain.setTargetAtTime(this.letterPlaying ? 0.09 : active ? 0.88 : 0.72, now, 0.45);
  }

  /** Muffle rain into cozy indoor lounge patter upon arrival */
  public setIndoorLoungeMode(indoor: boolean) {
    if (!this.ctx || !this.rainFilter || !this.rainGain) return;
    const now = this.ctx.currentTime;
    this.rainFilter.frequency.setTargetAtTime(indoor ? 540 : 1350, now, 0.8);
    this.rainGain.gain.setTargetAtTime(indoor ? 0.16 : 0.28, now, 0.8);
  }

  public duckMusic(duck: boolean) {
    if (!this.ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(duck ? 0.09 : 0.72, this.ctx.currentTime, 0.35);
  }

  public async toggleLetterReading(): Promise<boolean> {
    if (!this.letterAudio) return false;

    if (this.letterPlaying) {
      this.letterAudio.pause();
      this.letterPlaying = false;
      this.duckMusic(false);
      this.emit();
      return false;
    }

    this.letterHasFile = await this.checkAudioFileExists(FARID_LETTER.audioSrc);
    if (!this.letterHasFile) {
      this.emit();
      return false;
    }

    this.duckMusic(true);
    try {
      await this.letterAudio.play();
      this.letterPlaying = true;
    } catch {
      this.letterPlaying = false;
      this.duckMusic(false);
    }
    this.emit();
    return this.letterPlaying;
  }

  public getLetterProgress(): { current: number; duration: number; playing: boolean; hasFile: boolean } {
    return {
      current: this.letterAudio?.currentTime ?? 0,
      duration: this.letterAudio?.duration || 0,
      playing: this.letterPlaying,
      hasFile: this.letterHasFile,
    };
  }

  public seekLetter(ratio: number) {
    if (this.letterAudio && this.letterAudio.duration) {
      this.letterAudio.currentTime = Math.max(0, Math.min(1, ratio)) * this.letterAudio.duration;
    }
  }

  /** Returns normalized 0..1 audio energy & 16 frequency bars for visualizers */
  public getAudioMetrics(): { level: number; bars: number[] } {
    if (!this.analyser || !this.playing) {
      return { level: 0.08, bars: new Array(16).fill(0.06) };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bars: number[] = [];
    for (let i = 0; i < 16; i++) {
      const val = this.freqData[i * 2] / 255;
      bars.push(val);
      sum += val;
    }
    return {
      level: Math.min(1, (sum / 16) * 1.4),
      bars,
    };
  }

  public getState() {
    return {
      initialized: this.initialized,
      muted: this.muted,
      playing: this.playing,
      mode: this.mode,
      trackIndex: this.trackIndex,
      currentTrack: PLAYLIST[this.trackIndex],
      usingSynthFallback: this.usingSynthFallback,
      radioHasFile: this.radioHasFile,
      letterPlaying: this.letterPlaying,
      letterHasFile: this.letterHasFile,
    };
  }
}

export const audioEngine = new AudioEngine();
