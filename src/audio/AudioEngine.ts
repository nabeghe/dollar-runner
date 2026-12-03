import type { GamePhase, VehicleType } from '../data/milestones';
import { PERSIAN_VOICE_CLIPS } from './persianVoiceBank';

export type DialogueSpeaker = 'rial' | 'dollar' | 'doll' | 'narrator';
export type PersianVoiceMode = 'auto' | 'cartoon' | 'off';

export interface SuspendedDialogueVoice {
  speaker: DialogueSpeaker;
  text: string;
  mood: string;
  resumeOffsetSec: number;
  clipDurationSec: number;
  hasAudioBuffer: boolean;
}

function normalizeDialogueKey(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/∞/g, ' بینهایت ')
    .replace(/[،؛؟!.,:;«»"'()—\-–…]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number; // 0..1
  musicVolume: number;  // 0..1
  sfxVolume: number;    // 0..1
  voiceVolume: number;  // 0..1
  persianVoiceMode: PersianVoiceMode;
}

type MusicMood = GamePhase | 'menu' | 'stopped_idle' | 'cutscene';

// Vowel formant frequencies (F1, F2) for expressive cartoon character voices!
const VOWELS: Record<string, [number, number]> = {
  a: [780, 1180],
  e: [520, 1950],
  i: [310, 2350],
  o: [460, 880],
  u: [330, 740],
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private dialogueBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private initialized = false;
  private isPlaying = false;
  private currentMood: MusicMood = 'menu';
  private stepIndex = 0;
  private nextNoteTime = 0;
  private lastFootstepTime = 0;
  private cachedPersianVoice: SpeechSynthesisVoice | null = null;
  private speechVoicesHooked = false;
  private lastDialogueVoiceTs = 0;
  private isDecodingDialogue = false;
  private decodeStartMs = 0;
  private dialogueFallbackEndMs = 0;
  private dialogueStartCtxTime = 0;
  private dialogueStartOffsetSec = 0;
  private dialogueClipDurationSec = 0;
  private dialogueEndCtxTime = 0;
  private activeDialogueSpeaker: DialogueSpeaker | null = null;
  private activeDialogueText = '';
  private activeDialogueMood = 'normal';
  private activeDialogueHasBuffer = false;
  private decodedVoiceCache = new Map<string, AudioBuffer>();
  private decodingVoicePromises = new Map<string, Promise<AudioBuffer | null>>();
  private activeDialogueSource: AudioBufferSourceNode | null = null;
  private dialogueSerial = 0;

  public settings: AudioSettings = {
    muted: false,
    masterVolume: 0.78,
    musicVolume: 0.44,
    sfxVolume: 0.85,
    voiceVolume: 0.92,
    persianVoiceMode: 'auto',
  };

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 20;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.musicDuckGain = this.ctx.createGain();
    this.musicDuckGain.gain.value = 1.0;
    this.sfxGain = this.ctx.createGain();
    this.voiceGain = this.ctx.createGain();

    this.musicGain.connect(this.musicDuckGain);
    this.musicDuckGain.connect(compressor);
    this.sfxGain.connect(compressor);
    this.voiceGain.connect(compressor);
    this.dialogueBus = this.ctx.createGain();
    this.dialogueBus.connect(this.voiceGain);
    compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this._initSpeechVoices();

    // Pre-generate 1 second white-noise buffer once for zero GC during gameplay
    const bufLen = Math.floor(this.ctx.sampleRate * 1.0);
    this.noiseBuffer = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._applyGains();
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.initialized = true;
  }

  public applySettings(partial: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this._applyGains();
    if (this.settings.muted || this.settings.voiceVolume <= 0.02 || this.settings.persianVoiceMode === 'off') {
      this.stopDialogueVoice();
    }
  }

  private _applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.voiceGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    const voiceVol = this.settings.persianVoiceMode === 'off' ? 0 : this.settings.voiceVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.025);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.025);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.025);
    this.voiceGain.gain.setTargetAtTime(voiceVol, now, 0.025);
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing && this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }
  }

  public setMood(mood: MusicMood): void {
    this.currentMood = mood;
  }

  public update(speedFactor = 1.0): void {
    if (!this.initialized || !this.isPlaying || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.nextNoteTime < now - 0.25) {
      this.nextNoteTime = now + 0.03;
    }
    while (this.nextNoteTime < now + 0.14) {
      this._scheduleStep(this.nextNoteTime, this.stepIndex, this.currentMood);
      const baseStep = this._getStepDuration(this.currentMood);
      const stepDur = baseStep / Math.max(0.75, Math.min(1.4, speedFactor));
      this.nextNoteTime += stepDur;
      this.stepIndex++;
    }
  }

  private _getStepDuration(mood: MusicMood): number {
    switch (mood) {
      case 'menu': return 0.22;
      case 'stopped_idle': return 0.26;
      case 'cutscene': return 0.28;
      case 'calm': return 0.20;
      case 'cooldown': return 0.23;
      case 'wake_up': return 0.175;
      case 'accelerating': return 0.155;
      case 'surge': return 0.138;
      case 'explosion': return 0.125;
      case 'hyper_drive': return 0.11;
      case 'infinite': return 0.105;
      default: return 0.18;
    }
  }

  private _midiToFreq(m: number): number {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  private _playTone(
    time: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    target: GainNode,
    slideToFreq?: number,
    filterHz?: number
  ): void {
    if (!this.ctx || freq <= 0 || dur <= 0) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (slideToFreq && slideToFreq > 10) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, time + dur);
    }

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + Math.min(0.014, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    if (filterHz) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterHz, time);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(target);
    osc.start(time);
    osc.stop(time + dur + 0.025);
  }

  private _playNoise(
    time: number,
    dur: number,
    vol: number,
    target: GainNode,
    filterType: BiquadFilterType,
    freq: number,
    q = 1.0
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.setValueAtTime(q, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, vol), time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(target);
    src.start(time, Math.random() * 0.4, dur + 0.02);
  }

  private _playDrum(time: number, kind: 'kick' | 'snare' | 'hat' | 'tombak_tom' | 'tombak_bak', vol = 0.35): void {
    if (!this.ctx || !this.musicGain) return;
    if (kind === 'kick' || kind === 'tombak_tom') {
      const startF = kind === 'tombak_tom' ? 195 : 150;
      const endF = kind === 'tombak_tom' ? 78 : 38;
      this._playTone(time, startF, 0.14, 'sine', vol, this.musicGain, endF);
    } else if (kind === 'tombak_bak') {
      this._playTone(time, 340, 0.065, 'triangle', vol * 0.7, this.musicGain, 210);
      this._playNoise(time, 0.055, vol * 0.35, this.musicGain, 'bandpass', 2200, 2.2);
    } else if (kind === 'snare') {
      this._playTone(time, 180, 0.08, 'triangle', vol * 0.45, this.musicGain, 95);
      this._playNoise(time, 0.12, vol * 0.58, this.musicGain, 'bandpass', 1750, 1.1);
    } else {
      this._playNoise(time, 0.042, vol * 0.32, this.musicGain, 'highpass', 6800, 0.8);
    }
  }

  // ==================== ADAPTIVE SOUNDTRACK SEQUENCER ====================
  private _scheduleStep(time: number, step: number, mood: MusicMood): void {
    if (!this.musicGain) return;
    const mg = this.musicGain;
    const s = step % 16;

    if (mood === 'stopped_idle') {
      // Goofy tiptoe / cheeky comedy elevator pizzicato while stopped!
      const pizz = [60, 0, 63, 0, 67, 0, 66, 0, 65, 0, 62, 0, 60, 0, 55, 0];
      if (pizz[s]) {
        this._playTone(time, this._midiToFreq(pizz[s]), 0.14, 'triangle', 0.22, mg);
      }
      if (s % 4 === 0) this._playDrum(time, 'tombak_bak', 0.16);
      if (s === 0 || s === 8) this._playTone(time, this._midiToFreq(48), 0.32, 'sine', 0.18, mg);
      return;
    }

    if (mood === 'menu' || mood === 'cutscene') {
      // Catchy, buoyant Subway-Surfers-meets-Persian-grooves theme!
      const lead = [72, 0, 75, 77, 79, 0, 77, 75, 72, 0, 70, 72, 75, 0, 74, 0];
      const bass = [48, 0, 48, 0, 53, 0, 55, 0, 48, 0, 46, 0, 48, 0, 55, 0];
      if (lead[s]) this._playTone(time, this._midiToFreq(lead[s]), 0.19, 'triangle', 0.2, mg, undefined, 2400);
      if (bass[s]) this._playTone(time, this._midiToFreq(bass[s]), 0.22, 'sine', 0.22, mg);
      if (s % 4 === 0) this._playDrum(time, 'tombak_tom', 0.28);
      if (s % 4 === 2) this._playDrum(time, 'tombak_bak', 0.24);
      if (s % 2 === 1) this._playDrum(time, 'hat', 0.14);
      return;
    }

    if (mood === 'calm') {
      // Sunny upbeat Persian 6/8-accented cheerful Tehran boulevard funk!
      const melody = [72, 0, 76, 79, 0, 76, 74, 0, 77, 0, 79, 81, 79, 0, 74, 0];
      const bass = [48, 0, 0, 55, 0, 0, 50, 0, 53, 0, 55, 0, 48, 0, 55, 0];
      if (melody[s]) this._playTone(time, this._midiToFreq(melody[s]), 0.17, 'triangle', 0.22, mg);
      if (bass[s]) this._playTone(time, this._midiToFreq(bass[s]), 0.24, 'sine', 0.24, mg);
      if (s === 0 || s === 6 || s === 12) this._playDrum(time, 'tombak_tom', 0.32);
      if (s === 3 || s === 9 || s === 14) this._playDrum(time, 'tombak_bak', 0.26);
      if (s % 2 === 0) this._playDrum(time, 'hat', 0.15);
    } else if (mood === 'cooldown') {
      // Playful relief bounce (time to catch Mr. Dollar!)
      const melody = [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 77, 0, 74, 72, 67, 0];
      if (melody[s]) this._playTone(time, this._midiToFreq(melody[s]), 0.20, 'sine', 0.22, mg);
      if (s % 4 === 0) this._playTone(time, this._midiToFreq(s < 8 ? 48 : 45), 0.35, 'triangle', 0.20, mg);
      if (s % 4 === 2) this._playDrum(time, 'tombak_bak', 0.22);
    } else if (mood === 'wake_up') {
      // Subway Surfers energetic chase bassline!
      const bass = [48, 51, 55, 51, 50, 53, 57, 53, 48, 51, 55, 58, 55, 53, 50, 46];
      const lead = [72, 0, 75, 0, 79, 0, 0, 75, 74, 0, 77, 0, 79, 82, 79, 0];
      this._playTone(time, this._midiToFreq(bass[s]), 0.15, 'triangle', 0.25, mg);
      if (lead[s]) this._playTone(time, this._midiToFreq(lead[s]), 0.15, 'sawtooth', 0.11, mg, undefined, 2200);
      if (s % 4 === 0) this._playDrum(time, 'kick', 0.36);
      if (s % 4 === 2) this._playDrum(time, 'snare', 0.28);
      this._playDrum(time, 'hat', 0.16);
    } else if (mood === 'accelerating') {
      // Driving synthwave chase (1390s!)
      const arp = [60, 63, 67, 72, 67, 63, 60, 67, 58, 62, 65, 70, 65, 62, 58, 65];
      this._playTone(time, this._midiToFreq(arp[s]), 0.13, 'sawtooth', 0.13, mg, undefined, 2600);
      if (s % 2 === 0) this._playTone(time, this._midiToFreq(s < 8 ? 36 : 34), 0.15, 'square', 0.13, mg, undefined, 800);
      if (s % 4 === 0) this._playDrum(time, 'kick', 0.42);
      if (s % 4 === 2) this._playDrum(time, 'snare', 0.32);
      this._playDrum(time, 'hat', 0.18);
    } else if (mood === 'surge') {
      // High-adrenaline racing chase!
      const lead = [64, 67, 71, 76, 71, 67, 74, 71, 65, 69, 72, 77, 72, 69, 76, 72];
      this._playTone(time, this._midiToFreq(lead[s]), 0.11, 'sawtooth', 0.15, mg, undefined, 3200);
      this._playTone(time, this._midiToFreq(s < 8 ? 40 : 41), 0.11, 'square', 0.14, mg, undefined, 750);
      if (s % 2 === 0) this._playDrum(time, 'kick', 0.45);
      if (s % 4 === 2) this._playDrum(time, 'snare', 0.36);
      this._playDrum(time, 'hat', 0.22);
    } else if (mood === 'explosion') {
      // Space electro cosmic chaos!
      const arp = [69, 72, 76, 81, 84, 81, 76, 72, 67, 71, 74, 79, 83, 79, 74, 71];
      this._playTone(time, this._midiToFreq(arp[s]), 0.10, 'sawtooth', 0.15, mg, undefined, 3600);
      this._playTone(time, this._midiToFreq(s % 2 === 0 ? 33 : 45), 0.10, 'sawtooth', 0.14, mg, undefined, 700);
      if (s % 2 === 0) this._playDrum(time, 'kick', 0.48);
      if (s % 4 === 2) this._playDrum(time, 'snare', 0.38);
      this._playDrum(time, 'hat', 0.24);
    } else {
      // hyper_drive & infinite: Euphoric neon cosmic rave!
      const shift = mood === 'infinite' ? ((Math.floor(step / 32) % 3) * 2) : 0;
      const arp = [72, 76, 79, 84, 88, 91, 88, 84, 74, 77, 81, 86, 89, 93, 89, 86];
      this._playTone(time, this._midiToFreq(arp[s] + shift), 0.088, 'sawtooth', 0.16, mg, undefined, 4200);
      this._playTone(time, this._midiToFreq(36 + shift + (s % 4) * 3), 0.088, 'square', 0.14, mg, undefined, 820);
      this._playDrum(time, 'kick', s % 2 === 0 ? 0.50 : 0.24);
      if (s % 4 === 2) this._playDrum(time, 'snare', 0.42);
      this._playDrum(time, 'hat', 0.26);
    }
  }

  // ==================== EXPRESSIVE FORMANT CHARACTER VOICES ====================
  // Synthesizes cute, funny vocal syllables using glottal sawtooth + dual vowel formants!
  private _speakSyllable(
    time: number,
    basePitch: number,
    endPitch: number,
    dur: number,
    vowel: keyof typeof VOWELS,
    vol = 0.42,
    vibratoHz = 0,
    vibratoDepth = 0,
    targetBus?: GainNode | null,
    formantQ = 5.5
  ): void {
    const dest = targetBus ?? this.voiceGain;
    if (!this.ctx || !dest || this.settings.muted || this.settings.persianVoiceMode === 'off') return;
    const [f1, f2] = VOWELS[vowel] || VOWELS.a;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(basePitch, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endPitch), time + dur);

    if (vibratoHz > 0 && vibratoDepth > 0) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoHz, time);
      lfoGain.gain.setValueAtTime(vibratoDepth, time);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(time);
      lfo.stop(time + dur + 0.03);
    }

    const filter1 = this.ctx.createBiquadFilter();
    filter1.type = 'bandpass';
    filter1.frequency.setValueAtTime(f1, time);
    filter1.Q.setValueAtTime(formantQ, time);

    const filter2 = this.ctx.createBiquadFilter();
    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(f2, time);
    filter2.Q.setValueAtTime(formantQ + 2.0, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + Math.min(0.02, dur * 0.25));
    env.gain.setValueAtTime(vol * 0.85, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter1);
    osc.connect(filter2);
    filter1.connect(env);
    filter2.connect(env);
    env.connect(dest);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  // ==================== PERSIAN DIALOGUE VOICE SYSTEM (TTS + PROCEDURAL PHONEME-FORMANT) ====================
  private _initSpeechVoices(): void {
    if (this.speechVoicesHooked || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.speechVoicesHooked = true;
    try {
      this._findPersianVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.cachedPersianVoice = null;
        this._findPersianVoice();
      });
    } catch {
      // Ignore environments where speechSynthesis throws
    }
  }

  private _findPersianVoice(): SpeechSynthesisVoice | null {
    if (this.cachedPersianVoice) return this.cachedPersianVoice;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      const fa =
        voices.find((v) => v.lang.toLowerCase() === 'fa-ir') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('fa')) ||
        voices.find((v) => /persian|farsi/i.test(v.name));
      this.cachedPersianVoice = fa ?? null;
      return this.cachedPersianVoice;
    } catch {
      return null;
    }
  }

  public hasSystemPersianVoice(): boolean {
    return Object.keys(PERSIAN_VOICE_CLIPS).length > 0 || this._findPersianVoice() !== null;
  }

  private _decodeVoiceClip(text: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return Promise.resolve(null);
    const key = normalizeDialogueKey(text);
    const cached = this.decodedVoiceCache.get(key);
    if (cached) return Promise.resolve(cached);

    const existing = this.decodingVoicePromises.get(key);
    if (existing) return existing;

    const b64 = PERSIAN_VOICE_CLIPS[key];
    if (!b64) return Promise.resolve(null);

    const p = (async () => {
      try {
        if (!this.ctx) return null;
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        const buf = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
        this.decodedVoiceCache.set(key, buf);
        return buf;
      } catch {
        return null;
      } finally {
        this.decodingVoicePromises.delete(key);
      }
    })();

    this.decodingVoicePromises.set(key, p);
    return p;
  }

  public preloadDialogue(text: string): void {
    if (!this.initialized || !this.ctx || this.settings.persianVoiceMode === 'cartoon') return;
    void this._decodeVoiceClip(text);
  }

  private _setMusicDucking(ducked: boolean): void {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    this.musicDuckGain.gain.setTargetAtTime(ducked ? 0.36 : 1.0, now, ducked ? 0.05 : 0.16);
  }

  public isDialoguePlaying(): boolean {
    if (this.isDecodingDialogue) {
      if (performance.now() - this.decodeStartMs > 4000) {
        this.isDecodingDialogue = false;
      } else {
        return true;
      }
    }
    if (this.activeDialogueSource !== null) {
      if (this.ctx && this.dialogueEndCtxTime > 0 && this.ctx.currentTime > this.dialogueEndCtxTime + 0.5) {
        try {
          this.activeDialogueSource.onended = null;
          this.activeDialogueSource.stop();
          this.activeDialogueSource.disconnect();
        } catch {
          // Ignore
        }
        this.activeDialogueSource = null;
        this.dialogueEndCtxTime = 0;
        this.activeDialogueSpeaker = null;
        this.activeDialogueText = '';
        this.activeDialogueHasBuffer = false;
        this._setMusicDucking(false);
      } else {
        return true;
      }
    }
    if (performance.now() < this.dialogueFallbackEndMs) return true;
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking &&
      performance.now() < this.dialogueFallbackEndMs + 1500
    ) {
      return true;
    }
    return false;
  }

  public getRemainingDialogueSeconds(): number {
    if (!this.isDialoguePlaying()) return 0;
    if (this.isDecodingDialogue) return 0.6;
    if (this.activeDialogueSource !== null && this.ctx) {
      return Math.max(0, this.dialogueEndCtxTime - this.ctx.currentTime);
    }
    if (performance.now() < this.dialogueFallbackEndMs) {
      return Math.max(0, (this.dialogueFallbackEndMs - performance.now()) / 1000);
    }
    return 0.4;
  }

  public getActiveDialogueSpeaker(): DialogueSpeaker | null {
    return this.isDialoguePlaying() ? this.activeDialogueSpeaker : null;
  }

  public getClipDurationIfDecoded(text: string): number | null {
    const key = normalizeDialogueKey(text);
    const buf = this.decodedVoiceCache.get(key);
    return buf ? buf.duration : null;
  }

  public pauseCurrentDialogueSmoothly(): SuspendedDialogueVoice | null {
    if (!this.isDialoguePlaying() || !this.activeDialogueSpeaker || !this.activeDialogueText) {
      return null;
    }

    let resumeOffsetSec = 0;
    if (this.activeDialogueHasBuffer && this.ctx && this.activeDialogueSource) {
      const played = Math.max(0, this.ctx.currentTime - this.dialogueStartCtxTime);
      const currentPos = this.dialogueStartOffsetSec + played;
      // Back up slightly (~0.22s) so resuming continues smoothly in context without clipping a syllable
      resumeOffsetSec = Math.max(0, currentPos - 0.22);
      if (this.dialogueClipDurationSec > 0 && resumeOffsetSec >= this.dialogueClipDurationSec - 0.35) {
        return null;
      }
    }

    const saved: SuspendedDialogueVoice = {
      speaker: this.activeDialogueSpeaker,
      text: this.activeDialogueText,
      mood: this.activeDialogueMood,
      resumeOffsetSec,
      clipDurationSec: this.dialogueClipDurationSec,
      hasAudioBuffer: this.activeDialogueHasBuffer,
    };

    // Smoothly fade out the paused dialogue bus over ~110ms before stopping so there is zero click or abrupt cut!
    this.dialogueSerial++;
    this.isDecodingDialogue = false;
    this.dialogueFallbackEndMs = 0;
    this.dialogueStartCtxTime = 0;
    this.dialogueStartOffsetSec = 0;
    this.dialogueClipDurationSec = 0;
    this.dialogueEndCtxTime = 0;
    this.activeDialogueSpeaker = null;
    this.activeDialogueText = '';
    this.activeDialogueMood = 'normal';
    this.activeDialogueHasBuffer = false;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    const oldSrc = this.activeDialogueSource;
    if (oldSrc) {
      oldSrc.onended = null;
      this.activeDialogueSource = null;
    }

    if (this.ctx && this.voiceGain && this.dialogueBus) {
      const oldBus = this.dialogueBus;
      const now = this.ctx.currentTime;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), now);
        oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.11);
      } catch {
        // Ignore
      }
      window.setTimeout(() => {
        try {
          oldSrc?.stop();
          oldSrc?.disconnect();
          oldBus.disconnect();
        } catch {
          // Ignore already-stopped source
        }
      }, 135);

      this.dialogueBus = this.ctx.createGain();
      this.dialogueBus.connect(this.voiceGain);
    }

    return saved;
  }

  public resumeDialogueVoice(saved: SuspendedDialogueVoice, fadeInSec = 0.16): void {
    const offset = saved.hasAudioBuffer ? Math.max(0, saved.resumeOffsetSec) : 0;
    this.speakDialogue(saved.speaker, saved.text, saved.mood, true, 0.02, fadeInSec, offset);
  }

  public stopDialogueVoice(): void {
    this.dialogueSerial++;
    this.isDecodingDialogue = false;
    this.dialogueFallbackEndMs = 0;
    this.dialogueStartCtxTime = 0;
    this.dialogueStartOffsetSec = 0;
    this.dialogueClipDurationSec = 0;
    this.dialogueEndCtxTime = 0;
    this.activeDialogueSpeaker = null;
    this.activeDialogueText = '';
    this.activeDialogueMood = 'normal';
    this.activeDialogueHasBuffer = false;
    if (this.activeDialogueSource) {
      try {
        this.activeDialogueSource.onended = null;
        this.activeDialogueSource.stop();
        this.activeDialogueSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.activeDialogueSource = null;
    }
    this._setMusicDucking(false);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (!this.ctx || !this.voiceGain || !this.dialogueBus) return;
    const oldBus = this.dialogueBus;
    const now = this.ctx.currentTime;
    try {
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setTargetAtTime(0.0001, now, 0.012);
      window.setTimeout(() => {
        try {
          oldBus.disconnect();
        } catch {
          // Ignore
        }
      }, 75);
    } catch {
      // Ignore
    }
    this.dialogueBus = this.ctx.createGain();
    this.dialogueBus.connect(this.voiceGain);
  }

  private _sanitizePersianText(text: string): string {
    return text
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/[«»"()]/g, ' ')
      .replace(/\.{2,}/g, '، ')
      .replace(/!/g, '!')
      .replace(/\s+/g, ' ')
      .trim();
  }

  public speakDialogue(
    speaker: DialogueSpeaker,
    text: string,
    mood = 'normal',
    allowInterrupt = true,
    delaySec = 0,
    fadeInSec = 0.03,
    startOffsetSec = 0
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      this.settings.muted ||
      this.settings.persianVoiceMode === 'off' ||
      this.settings.voiceVolume <= 0.02
    ) {
      return;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const nowMs = performance.now();
    if (!allowInterrupt && this.isDialoguePlaying()) {
      return;
    }

    this.stopDialogueVoice();
    this.lastDialogueVoiceTs = nowMs;
    this.activeDialogueSpeaker = speaker;
    this.activeDialogueText = text;
    this.activeDialogueMood = mood;
    this.activeDialogueHasBuffer = false;
    const mySerial = this.dialogueSerial;

    if (this.dialogueBus && (delaySec > 0 || fadeInSec > 0.02)) {
      const now = this.ctx.currentTime;
      const startAt = now + Math.max(0, delaySec);
      this.dialogueBus.gain.cancelScheduledValues(now);
      this.dialogueBus.gain.setValueAtTime(0.0001, now);
      this.dialogueBus.gain.setValueAtTime(0.0001, startAt);
      this.dialogueBus.gain.linearRampToValueAtTime(1.0, startAt + Math.max(0.02, fadeInSec));
    }

    // 1. Real Studio Neural Persian Voice Bank (100% offline, works identically across all OS/browsers & file://!)
    const key = normalizeDialogueKey(text);
    if (this.settings.persianVoiceMode !== 'cartoon' && key && PERSIAN_VOICE_CLIPS[key]) {
      const startBuffer = (buf: AudioBuffer) => {
        if (mySerial === this.dialogueSerial) {
          this.isDecodingDialogue = false;
        }
        if (!this.ctx || !this.dialogueBus || mySerial !== this.dialogueSerial || this.settings.muted) return;
        if (mood === 'doll' && startOffsetSec <= 0.05) {
          this._playEmoteChime(speaker);
        }
        const safeOffset = startOffsetSec > 0 && startOffsetSec < buf.duration - 0.25 ? startOffsetSec : 0;
        const startAt = this.ctx.currentTime + Math.max(0, delaySec);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const boostGain = this.ctx.createGain();
        boostGain.gain.value = 1.28;
        src.connect(boostGain);
        boostGain.connect(this.dialogueBus);
        this.activeDialogueSource = src;
        this.activeDialogueHasBuffer = true;
        this.dialogueStartCtxTime = startAt;
        this.dialogueStartOffsetSec = safeOffset;
        this.dialogueClipDurationSec = buf.duration;
        this.dialogueEndCtxTime = startAt + Math.max(0, buf.duration - safeOffset);
        this._setMusicDucking(true);
        src.onended = () => {
          if (this.activeDialogueSource === src) {
            this.activeDialogueSource = null;
          }
          if (mySerial === this.dialogueSerial) {
            this.dialogueStartCtxTime = 0;
            this.dialogueStartOffsetSec = 0;
            this.dialogueClipDurationSec = 0;
            this.dialogueEndCtxTime = 0;
            this.activeDialogueSpeaker = null;
            this.activeDialogueText = '';
            this.activeDialogueHasBuffer = false;
            this._setMusicDucking(false);
          }
        };
        src.start(startAt, safeOffset);
      };

      const cached = this.decodedVoiceCache.get(key);
      if (cached) {
        startBuffer(cached);
        return;
      }

      this.isDecodingDialogue = true;
      this.decodeStartMs = performance.now();
      void this._decodeVoiceClip(text).then((buf) => {
        if (mySerial !== this.dialogueSerial) return;
        this.isDecodingDialogue = false;
        if (buf) {
          startBuffer(buf);
        } else {
          this._speakFallbackDialogue(speaker, text, mood);
        }
      });
      return;
    }

    this._speakFallbackDialogue(speaker, text, mood);
  }

  private _speakFallbackDialogue(speaker: DialogueSpeaker, text: string, mood: string): void {
    const clean = this._sanitizePersianText(text);
    if (!clean) return;

    // 2. OS/browser Persian TTS if available and enabled ('auto')
    const faVoice = this.settings.persianVoiceMode === 'auto' ? this._findPersianVoice() : null;
    if (faVoice && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        if (mood === 'doll') {
          this._playEmoteChime(speaker);
        }
        const utt = new SpeechSynthesisUtterance(clean);
        utt.voice = faVoice;
        utt.lang = faVoice.lang || 'fa-IR';
        utt.volume = Math.min(1, Math.max(0.05, this.settings.masterVolume * this.settings.voiceVolume));

        switch (speaker) {
          case 'dollar':
            utt.pitch = mood === 'panic' ? 1.55 : 1.34;
            utt.rate = mood === 'panic' ? 1.24 : 1.14;
            break;
          case 'doll':
            utt.pitch = 1.52;
            utt.rate = 0.95;
            break;
          case 'narrator':
            utt.pitch = 0.84;
            utt.rate = 1.02;
            break;
          default: // rial
            utt.pitch = mood === 'rial_hero' ? 0.95 : 0.87;
            utt.rate = 1.06;
            break;
        }

        const mySerial = this.dialogueSerial;
        this.dialogueFallbackEndMs = performance.now() + Math.min(8000, Math.max(1800, clean.length * 85));
        utt.onend = () => {
          if (mySerial === this.dialogueSerial) {
            this.dialogueFallbackEndMs = 0;
            this.activeDialogueSpeaker = null;
          }
        };
        utt.onerror = () => {
          if (mySerial === this.dialogueSerial) {
            this.dialogueFallbackEndMs = 0;
            this._speakPersianPhonetic(speaker, clean, mood);
          }
        };
        window.speechSynthesis.speak(utt);
        return;
      } catch {
        // Fallback smoothly to procedural Persian speech
      }
    }

    // 3. Procedural cartoon formant speech
    this._speakPersianPhonetic(speaker, clean, mood);
  }

  private _playEmoteChime(speaker: DialogueSpeaker): void {
    if (!this.ctx || !this.dialogueBus) return;
    const now = this.ctx.currentTime;
    if (speaker === 'doll') {
      this._playTone(now, 659.25, 0.09, 'triangle', 0.28, this.dialogueBus);
      this._playTone(now + 0.09, 783.99, 0.1, 'triangle', 0.28, this.dialogueBus);
    }
  }

  private _speakPersianPhonetic(speaker: DialogueSpeaker, text: string, mood: string): void {
    if (!this.ctx || !this.dialogueBus) return;
    const bus = this.dialogueBus;
    const now = this.ctx.currentTime + 0.02;

    const profiles: Record<
      DialogueSpeaker,
      { baseHz: number; rangeHz: number; sylDur: number; gap: number; vibHz: number; vibDepth: number; q: number; vol: number }
    > = {
      rial: {
        baseHz: mood === 'rial_hero' ? 196 : 168,
        rangeHz: 46,
        sylDur: 0.088,
        gap: 0.018,
        vibHz: 5.5,
        vibDepth: 4.5,
        q: 5.4,
        vol: 0.44,
      },
      dollar: {
        baseHz: mood === 'panic' ? 545 : 415,
        rangeHz: mood === 'panic' ? 135 : 92,
        sylDur: 0.068,
        gap: 0.014,
        vibHz: mood === 'panic' ? 18 : 10,
        vibDepth: mood === 'panic' ? 22 : 10,
        q: 7.2,
        vol: 0.42,
      },
      doll: {
        baseHz: 495,
        rangeHz: 24,
        sylDur: 0.092,
        gap: 0.024,
        vibHz: 0,
        vibDepth: 0,
        q: 9.0,
        vol: 0.4,
      },
      narrator: {
        baseHz: 132,
        rangeHz: 34,
        sylDur: 0.094,
        gap: 0.022,
        vibHz: 4.0,
        vibDepth: 3.0,
        q: 4.8,
        vol: 0.46,
      },
    };

    const p = profiles[speaker];
    const words = text.split(/\s+/).filter(Boolean).slice(0, 8);
    if (words.length === 0) return;

    const FRICATIVES = new Set(['س', 'ص', 'ث', 'ش', 'ز', 'ذ', 'ض', 'ظ', 'ژ', 'خ', 'ف', 'ح']);
    const PLOSIVES = new Set(['پ', 'ب', 'ت', 'ط', 'د', 'ج', 'چ', 'ک', 'ق', 'گ']);
    const IMPLICIT_VOWELS: (keyof typeof VOWELS)[] = ['e', 'a', 'o'];

    interface PhonemeUnit {
      vowel: keyof typeof VOWELS;
      consonant: 'none' | 'sibilant' | 'breath' | 'plosive';
      pitchNorm: number;
      isWordEnd: boolean;
      pauseAfter: number;
      punct: 'none' | 'question' | 'exclaim';
    }

    const units: PhonemeUnit[] = [];
    for (let wi = 0; wi < words.length && units.length < 22; wi++) {
      const rawWord = words[wi];
      const punct: PhonemeUnit['punct'] = rawWord.includes('؟')
        ? 'question'
        : rawWord.includes('!')
          ? 'exclaim'
          : 'none';
      const hasClausePause = rawWord.includes('،') || rawWord.includes('.') || rawWord.includes('—');
      const letters = rawWord.replace(/[^\u0600-\u06FF\d۰-۹]/g, '');
      if (!letters) continue;

      let pendingCons: PhonemeUnit['consonant'] = 'none';
      const wordUnitsStart = units.length;

      for (let li = 0; li < letters.length; li++) {
        const ch = letters[li];
        const code = ch.charCodeAt(0);
        const pitchNorm = ((code * 7 + li * 13) % 100) / 100;

        if (ch === 'ا' || ch === 'آ' || ch === 'أ' || ch === 'إ' || ch === 'ع') {
          units.push({ vowel: 'a', consonant: pendingCons, pitchNorm, isWordEnd: false, pauseAfter: 0, punct: 'none' });
          pendingCons = 'none';
        } else if (ch === 'و') {
          units.push({ vowel: li === 0 ? 'o' : 'u', consonant: pendingCons, pitchNorm, isWordEnd: false, pauseAfter: 0, punct: 'none' });
          pendingCons = 'none';
        } else if (ch === 'ی' || ch === 'ئ') {
          units.push({ vowel: 'i', consonant: pendingCons, pitchNorm, isWordEnd: false, pauseAfter: 0, punct: 'none' });
          pendingCons = 'none';
        } else if (ch === 'ه' && li === letters.length - 1) {
          units.push({ vowel: 'e', consonant: pendingCons, pitchNorm, isWordEnd: false, pauseAfter: 0, punct: 'none' });
          pendingCons = 'none';
        } else {
          if (FRICATIVES.has(ch)) {
            pendingCons = ch === 'خ' || ch === 'ف' || ch === 'ح' ? 'breath' : 'sibilant';
          } else if (PLOSIVES.has(ch)) {
            pendingCons = 'plosive';
          } else if (pendingCons === 'none') {
            pendingCons = 'none';
          }
          // Persian consonant clusters carry short unwritten vowels (/e/, /a/, /o/)
          const nextCh = letters[li + 1];
          const nextIsVowel =
            nextCh === 'ا' || nextCh === 'آ' || nextCh === 'و' || nextCh === 'ی' || (nextCh === 'ه' && li + 1 === letters.length - 1);
          if (!nextIsVowel && (li % 2 === 1 || li === letters.length - 1)) {
            const v = IMPLICIT_VOWELS[(code + li) % IMPLICIT_VOWELS.length];
            units.push({ vowel: v, consonant: pendingCons, pitchNorm, isWordEnd: false, pauseAfter: 0, punct: 'none' });
            pendingCons = 'none';
          }
        }
      }

      if (units.length === wordUnitsStart) {
        units.push({ vowel: 'a', consonant: pendingCons, pitchNorm: 0.5, isWordEnd: true, pauseAfter: 0.045, punct });
      } else {
        const last = units[units.length - 1];
        last.isWordEnd = true;
        last.punct = punct;
        last.pauseAfter = hasClausePause ? 0.09 : 0.04;
      }
    }

    if (speaker === 'doll') {
      this._playEmoteChime('doll');
    }

    let t = now + (speaker === 'doll' ? 0.14 : 0);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const isFinal = i === units.length - 1;
      let startF = p.baseHz + (u.pitchNorm - 0.35) * p.rangeHz;
      if (u.isWordEnd) startF *= 1.09; // Persian word-final stress!
      if (u.punct === 'exclaim') startF *= 1.15;

      let endF = startF * (u.isWordEnd ? 1.05 : 0.96);
      if (u.punct === 'question' || (isFinal && text.includes('؟'))) {
        endF = startF * 1.32;
      } else if (isFinal && !text.includes('!')) {
        endF = startF * 0.88;
      }

      const dur = p.sylDur * (u.isWordEnd ? 1.16 : 0.92) * (isFinal ? 1.25 : 1.0);
      const vol = p.vol * (u.punct === 'exclaim' ? 1.14 : 1.0);

      // Subtle consonant noise burst before the Persian vowel!
      if (u.consonant === 'sibilant') {
        this._playNoise(t, 0.024, vol * 0.24, bus, 'bandpass', 4800, 2.2);
      } else if (u.consonant === 'breath') {
        this._playNoise(t, 0.026, vol * 0.2, bus, 'bandpass', 1950, 1.5);
      } else if (u.consonant === 'plosive') {
        this._playNoise(t, 0.012, vol * 0.22, bus, 'bandpass', 1350, 1.8);
      }

      if (speaker === 'doll') {
        // Quantized robotic dual-tone voice
        this._speakSyllable(t, p.baseHz, p.baseHz, dur, u.vowel, vol, 0, 0, bus, p.q);
        this._playTone(t, p.baseHz * 1.5, dur * 0.85, 'triangle', vol * 0.22, bus);
      } else {
        const onsetF = u.consonant === 'plosive' ? startF * 0.84 : startF;
        this._speakSyllable(t, onsetF, endF, dur, u.vowel, vol, p.vibHz, p.vibDepth, bus, p.q);
      }

      t += dur + p.gap + u.pauseAfter;
    }
    this.dialogueFallbackEndMs = performance.now() + Math.max(400, (t - now) * 1000);
  }

  // Mr. Dollar: High, cheeky, smug cartoon laugh ("Ha-ha-he-he-haa!")
  public playDollarLaugh(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const notes: [number, number, number, keyof typeof VOWELS][] = [
      [0.0, 440, 520, 'a'],
      [0.10, 490, 560, 'e'],
      [0.20, 460, 540, 'a'],
      [0.30, 530, 640, 'i'],
      [0.42, 420, 340, 'a'],
    ];
    for (const [off, p1, p2, v] of notes) {
      this._speakSyllable(now + off, p1, p2, 0.085, v, 0.48, 12, 14);
    }
  }

  // Mr. Dollar: Playful multi-syllable smug taunt chatter
  public playDollarTaunt(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const vowels: (keyof typeof VOWELS)[] = ['e', 'a', 'i', 'o', 'a'];
    let t = now;
    for (let i = 0; i < 4; i++) {
      const p = 380 + ((i * 73) % 150) + Math.random() * 50;
      const dur = 0.07 + Math.random() * 0.05;
      this._speakSyllable(t, p, p * (i === 3 ? 1.28 : 0.92), dur, vowels[(i + Math.floor(Math.random() * 5)) % 5], 0.44, 9, 10);
      t += dur + 0.025;
    }
  }

  // Mr. Dollar: Cute curious tiptoe sneak ("Heeeey... pookh!")
  public playDollarSneak(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (this.settings.persianVoiceMode === 'cartoon') {
      this._speakSyllable(now, 420, 620, 0.14, 'e', 0.36);
      this._speakSyllable(now + 0.22, 540, 740, 0.09, 'i', 0.42);
    }
    // Cute cartoon tiptoe pluck
    if (this.sfxGain) {
      this._playTone(now + 0.08, 780, 0.06, 'sine', 0.22, this.sfxGain, 980);
      this._playTone(now + 0.34, 880, 0.06, 'sine', 0.22, this.sfxGain, 1180);
    }
  }

  // Mr. Dollar: Hilarious panicked squeal when Uncle Rial grabs/tags him! ("AAAIY! WA-WA-WAAAI!")
  public playDollarPanic(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._speakSyllable(now, 520, 880, 0.16, 'a', 0.56, 22, 35);
    this._speakSyllable(now + 0.17, 740, 560, 0.10, 'i', 0.50, 20, 25);
    this._speakSyllable(now + 0.28, 660, 940, 0.22, 'a', 0.54, 24, 40);
  }

  // Mr. Dollar: Boop nose & zip away!
  public playDollarBoop(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this._playTone(now, 320, 0.12, 'sine', 0.42, this.sfxGain, 760);
    }
    if (this.settings.persianVoiceMode === 'cartoon') {
      this._speakSyllable(now + 0.12, 480, 680, 0.11, 'u', 0.45);
      this.playDollarLaugh();
    }
  }

  // Uncle Rial: Jump grunt ("Hop!")
  public playRialJump(isDouble = false): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const p1 = isDouble ? 245 : 185;
    const p2 = isDouble ? 360 : 275;
    this._speakSyllable(now, p1, p2, 0.09, isDouble ? 'a' : 'o', 0.36);
    if (this.sfxGain) {
      this._playTone(now, isDouble ? 340 : 220, 0.14, 'sine', 0.24, this.sfxGain, isDouble ? 740 : 480);
    }
  }

  // Uncle Rial: Slide / Roll vocalization ("Hoof!")
  public playRialSlide(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._speakSyllable(now, 230, 145, 0.11, 'u', 0.32);
    if (this.sfxGain) {
      this._playNoise(now, 0.18, 0.25, this.sfxGain, 'bandpass', 1100, 1.4);
    }
  }

  // Uncle Rial: Heroic lunge / Grab warcry ("Ahaa! Begiramet!")
  public playRialLunge(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._speakSyllable(now, 195, 310, 0.11, 'a', 0.46);
    this._speakSyllable(now + 0.11, 260, 370, 0.15, 'a', 0.50, 14, 15);
    if (this.sfxGain) {
      this._playTone(now, 210, 0.24, 'sawtooth', 0.24, this.sfxGain, 920, 2600);
    }
  }

  // Uncle Rial: Hurt yelp ("AAAKH!")
  public playRialHurt(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._speakSyllable(now, 270, 130, 0.22, 'a', 0.52, 16, 18);
    if (this.sfxGain) {
      this._playTone(now, 175, 0.26, 'sawtooth', 0.42, this.sfxGain, 48, 1200);
    }
  }

  // Uncle Rial: Tea sip relief ("Mmm! Bah bah!")
  public playRialSipTea(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._speakSyllable(now, 180, 250, 0.16, 'o', 0.38);
    this._speakSyllable(now + 0.18, 220, 290, 0.14, 'a', 0.42);
    this.playPowerup();
  }

  // Uncle Rial: Tired panting when stopping after running!
  public playRialPant(): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (this.voiceGain) {
      this._playNoise(now, 0.14, 0.16, this.voiceGain, 'bandpass', 950, 2.5);
      this._playNoise(now + 0.26, 0.14, 0.14, this.voiceGain, 'bandpass', 850, 2.5);
    }
    this._speakSyllable(now + 0.02, 165, 135, 0.10, 'u', 0.24);
  }

  // Uncle Rial: Cutscene talking cadence
  public playRialTalk(excited = false): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const base = excited ? 225 : 175;
    const vs: (keyof typeof VOWELS)[] = ['a', 'o', 'e', 'a'];
    for (let i = 0; i < 4; i++) {
      this._speakSyllable(now + i * 0.11, base + (i % 2) * 35, base + 20, 0.085, vs[i], 0.4);
    }
  }

  // Central Bank Doll: Eerie-cute Red-Light chime + robotic tone!
  public playDollChant(isRedNow = false): void {
    if (!this.initialized || !this.ctx || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (!isRedNow) {
      // Warning melody (Green -> Yellow!)
      const notes = [659.25, 783.99, 659.25, 587.33];
      notes.forEach((f, i) => {
        if (this.voiceGain) this._playTone(now + i * 0.16, f, 0.14, 'triangle', 0.34, this.voiceGain);
      });
    } else {
      // RED LIGHT FREEZE SCAN!
      if (this.sfxGain) {
        this._playTone(now, 920, 0.22, 'square', 0.28, this.sfxGain, 440, 2200);
        this._playTone(now + 0.12, 1180, 0.28, 'sawtooth', 0.22, this.sfxGain, 660, 2600);
      }
      if (this.settings.persianVoiceMode === 'cartoon') {
        this._speakSyllable(now + 0.04, 520, 520, 0.26, 'i', 0.45);
      }
    }
  }

  // ==================== ARCADE GAMEPLAY SFX ====================
  public playLaneSwitch(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 240, 0.08, 'sine', 0.18, this.sfxGain, 420);
    this._playNoise(now, 0.07, 0.12, this.sfxGain, 'bandpass', 2200, 1.5);
  }

  public playFootstep(isMetalRoof = false): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFootstepTime < 0.12) return;
    this.lastFootstepTime = now;
    if (isMetalRoof) {
      this._playTone(now, 240 + Math.random() * 40, 0.045, 'triangle', 0.14, this.sfxGain, 120);
    } else {
      this._playNoise(now, 0.035, 0.09, this.sfxGain, 'lowpass', 650);
    }
  }

  public playCoin(combo = 1): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(480, (combo - 1) * 38);
    this._playTone(now, 987 + boost, 0.085, 'sine', 0.24, this.sfxGain);
    this._playTone(now + 0.06, 1318 + boost, 0.14, 'sine', 0.26, this.sfxGain);
  }

  public playTagSuccess(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._playTone(now + i * 0.055, f, 0.22, 'triangle', 0.32, this.sfxGain!);
    });
    if (this.settings.persianVoiceMode === 'cartoon') {
      this.playDollarPanic();
    }
  }

  public playPowerup(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      this._playTone(now + i * 0.05, f, 0.16, 'triangle', 0.24, this.sfxGain!);
    });
  }

  public playShieldBlock(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 440, 0.24, 'triangle', 0.34, this.sfxGain, 980);
  }

  public playBarrierSmash(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 155, 0.34, 'sine', 0.62, this.sfxGain, 28);
    this._playNoise(now, 0.38, 0.52, this.sfxGain, 'bandpass', 2400, 1.0);
    this._playTone(now + 0.04, 1480, 0.18, 'triangle', 0.24, this.sfxGain, 820);
  }

  public playTrainHorn(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 277.18, 0.36, 'sawtooth', 0.16, this.sfxGain, 260, 1100);
    this._playTone(now, 349.23, 0.36, 'sawtooth', 0.14, this.sfxGain, 330, 1100);
  }

  public playCarBrakeSkid(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 1320, 0.24, 'sawtooth', 0.11, this.sfxGain, 760, 2400);
    this._playNoise(now, 0.22, 0.18, this.sfxGain, 'bandpass', 1800, 3.0);
  }

  public playVehicleChange(vehicle: VehicleType): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (vehicle === 'bike') {
      this._playTone(now, 1760, 0.16, 'sine', 0.3, this.sfxGain);
      this._playTone(now + 0.13, 1760, 0.2, 'sine', 0.3, this.sfxGain);
    } else if (vehicle === 'moto' || vehicle === 'f1' || vehicle === 'car') {
      this._playTone(now, 80, 0.42, 'sawtooth', 0.26, this.sfxGain, 340, 1500);
    } else if (vehicle === 'scooter') {
      this._playTone(now, 720, 0.35, 'sine', 0.28, this.sfxGain, 240);
    } else if (vehicle === 'plane') {
      this._playTone(now, 160, 0.55, 'sawtooth', 0.2, this.sfxGain, 940, 2600);
    } else if (vehicle === 'rocket') {
      this._playTone(now, 120, 0.65, 'sawtooth', 0.36, this.sfxGain, 45, 900);
      this.playBarrierSmash();
    } else if (vehicle === 'ufo') {
      for (let i = 0; i < 6; i++) {
        this._playTone(now + i * 0.075, i % 2 === 0 ? 640 : 980, 0.085, 'sine', 0.24, this.sfxGain);
      }
    } else if (vehicle === 'comet' || vehicle === 'bigbang') {
      this._playTone(now, 190, 0.9, 'sawtooth', 0.45, this.sfxGain, 35, 1600);
      this.playBarrierSmash();
    }
  }

  public playCelebrate(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._playTone(now + i * 0.08, f, 0.24, 'triangle', 0.28, this.sfxGain!);
    });
  }

  public playSadTrombone(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 311.13, 0.3, 'sawtooth', 0.22, this.sfxGain, undefined, 1200);
    this._playTone(now + 0.33, 293.66, 0.3, 'sawtooth', 0.22, this.sfxGain, undefined, 1200);
    this._playTone(now + 0.66, 277.18, 0.3, 'sawtooth', 0.22, this.sfxGain, undefined, 1200);
    this._playTone(now + 0.99, 261.63, 0.85, 'sawtooth', 0.25, this.sfxGain, 228, 1100);
  }

  public playUiClick(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(now, 680, 0.055, 'triangle', 0.18, this.sfxGain, 920);
  }
}
