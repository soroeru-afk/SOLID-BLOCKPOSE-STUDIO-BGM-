export type SoundEffectType = 'mechanical' | 'retro' | 'ping' | 'wood' | 'pop';

export class SoundManager {
  private static ctx: AudioContext | null = null;
  private static masterGain: GainNode | null = null;
  private static sfxVolume: number = 0.5;
  private static bgmVolume: number = 0.3;
  private static isMuted: boolean = false;
  
  private static bgmAudioElement: HTMLAudioElement | null = null;
  private static bgmIsPlaying: boolean = false;

  private static getCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.updateMasterVolume();
    }
    return this.ctx;
  }

  static setMuted(muted: boolean) {
    this.isMuted = muted;
    this.updateMasterVolume();
  }

  static setVolume(volume: number) {
    this.sfxVolume = volume;
  }

  private static updateMasterVolume() {
    if (!this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 1, this.ctx!.currentTime, 0.05);
  }

  private static bgmOnEndedCallback: (() => void) | null = null;
  static setBgmEndedCallback(callback: () => void) {
    this.bgmOnEndedCallback = callback;
  }

  static hasLoadedBgm(): boolean {
    return Boolean(this.bgmAudioElement && this.bgmAudioElement.src && !this.bgmAudioElement.error);
  }

  static async loadBGM(file: File | Blob): Promise<string> {
    try {
      if (!this.bgmAudioElement) {
        this.bgmAudioElement = new Audio();
        this.bgmAudioElement.preload = 'auto';
        this.bgmAudioElement.onended = () => {
          this.bgmIsPlaying = false;
          if (this.bgmOnEndedCallback) {
            this.bgmOnEndedCallback();
          }
        };
        this.bgmAudioElement.onpause = () => {
          this.bgmIsPlaying = false;
        };
        this.bgmAudioElement.onplay = () => {
          this.bgmIsPlaying = true;
        };
      } else {
        this.bgmAudioElement.pause();
        this.bgmIsPlaying = false;
        if (this.bgmAudioElement.src && this.bgmAudioElement.src.startsWith('blob:')) {
          URL.revokeObjectURL(this.bgmAudioElement.src);
        }
      }

      const audioEl = this.bgmAudioElement;
      audioEl.muted = false;
      audioEl.volume = Math.max(0, Math.min(1, this.bgmVolume));
      const objectUrl = URL.createObjectURL(file);

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          audioEl.removeEventListener('loadeddata', onReady);
          audioEl.removeEventListener('canplay', onReady);
          audioEl.removeEventListener('error', onError);
          clearTimeout(timer);
        };
        const onReady = () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        };
        const onError = () => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error('Failed to decode audio data'));
        };
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve();
        }, 4000);

        audioEl.addEventListener('loadeddata', onReady);
        audioEl.addEventListener('canplay', onReady);
        audioEl.addEventListener('error', onError);
        audioEl.src = objectUrl;
        audioEl.load();
      });

      return (file as File).name || 'stored-track';
    } catch (e) {
      console.error('Failed to prepare audio stream:', e);
      throw e;
    }
  }

  static stopBGM() {
    if (this.bgmAudioElement) {
      this.bgmAudioElement.pause();
      this.bgmAudioElement.currentTime = 0;
    }
    this.bgmIsPlaying = false;
  }

  static pauseBGM() {
    if (this.bgmAudioElement) {
      this.bgmAudioElement.pause();
    }
    this.bgmIsPlaying = false;
  }

  static async playBGM(): Promise<boolean> {
    if (!this.bgmAudioElement || !this.bgmAudioElement.src) return false;

    this.bgmAudioElement.muted = false;
    this.bgmAudioElement.volume = Math.max(0, Math.min(1, this.bgmVolume));
    if (this.bgmAudioElement.ended) {
      this.bgmAudioElement.currentTime = 0;
    }

    if (!this.bgmAudioElement.paused) {
      this.bgmIsPlaying = true;
      return true;
    }

    try {
      await this.bgmAudioElement.play();
      this.bgmIsPlaying = true;
      return true;
    } catch (err) {
      console.error('Failed to play BGM:', err);
      this.bgmIsPlaying = false;
      return false;
    }
  }

  static setBgmVolume(volume: number) {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    if (this.bgmAudioElement) {
      this.bgmAudioElement.volume = this.bgmVolume;
    }
  }

  static getBgmTime(): number {
    return this.bgmAudioElement ? this.bgmAudioElement.currentTime : 0;
  }

  static getBgmDuration(): number {
    return this.bgmAudioElement ? this.bgmAudioElement.duration || 0 : 0;
  }

  static seekBgm(time: number) {
    if (this.bgmAudioElement) {
      this.bgmAudioElement.currentTime = time;
    }
  }

  static playPoseChange(type: SoundEffectType = 'mechanical', forceVolume?: number) {
    if (this.isMuted && forceVolume === undefined) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(this.masterGain!);
    
    // SFX volume relative to master
    const vol = (forceVolume !== undefined ? forceVolume : this.sfxVolume) * 0.5;
    
    if (vol <= 0) return;

    switch (type) {
      case 'mechanical':
        this.playMechanical(ctx, gain, now, vol);
        break;
      case 'retro':
        this.playRetro(ctx, gain, now, vol);
        break;
      case 'ping':
        this.playPing(ctx, gain, now, vol);
        break;
      case 'wood':
        this.playWood(ctx, gain, now, vol);
        break;
      case 'pop':
        this.playPop(ctx, gain, now, vol);
        break;
    }
  }

  private static playMechanical(ctx: AudioContext, gain: GainNode, now: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.connect(gain);
    osc.start();
    osc.stop(now + 0.15);

    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'sine';
    click.frequency.setValueAtTime(1200, now);
    clickGain.gain.setValueAtTime(vol * 0.5, now);
    clickGain.gain.linearRampToValueAtTime(0, now + 0.02);
    click.connect(clickGain);
    clickGain.connect(gain);
    click.start();
    click.stop(now + 0.02);
  }

  private static playRetro(ctx: AudioContext, gain: GainNode, now: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.1);
    osc.connect(gain);
    osc.start();
    osc.stop(now + 0.1);
  }

  private static playPing(ctx: AudioContext, gain: GainNode, now: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    osc.start();
    osc.stop(now + 0.3);
  }

  private static playWood(ctx: AudioContext, gain: GainNode, now: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.linearRampToValueAtTime(100, now + 0.05);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.08);
    osc.connect(gain);
    osc.start();
    osc.stop(now + 0.08);
  }

  private static playPop(ctx: AudioContext, gain: GainNode, now: number, vol: number) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.02);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.05);
    osc.connect(gain);
    osc.start();
    osc.stop(now + 0.05);
  }
}
