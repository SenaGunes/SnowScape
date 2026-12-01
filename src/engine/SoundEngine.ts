export class SoundEngine {
  private ctx: AudioContext | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private activityGain: GainNode | null = null;
  private activityFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  private enabled = false;
  private volume = 0.35;
  private activity = -1;
  private rustleIn = 11;

  public configure(enabled: boolean, volume: number, windStrength: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.enabled = enabled && this.volume > 0;

    if (!this.enabled) {
      if (this.ctx && this.master) {
        this.master.gain.value = 0;
        if (this.ctx.state !== 'closed') void this.ctx.suspend().catch(() => {});
      }
      return;
    }

    this.ensureContext();
    if (!this.ctx || !this.windGain || !this.windFilter || !this.master) return;

    void this.ctx.resume().catch(() => {});

    this.master.gain.value = this.volume;
    const windFactor = 0.25 + (Math.abs(windStrength) / 50) * 0.75;
    this.windGain.gain.setTargetAtTime(0.08 * windFactor, this.ctx.currentTime, 0.25);
    this.windFilter.frequency.setTargetAtTime(280 + Math.abs(windStrength) * 6, this.ctx.currentTime, 0.25);
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    // Create soft procedural pink-ish wind noise loop
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    this.noise = buffer;
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.5;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 340;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.activityGain = this.ctx.createGain();
    this.activityGain.gain.value = 0;
    this.activityFilter = this.ctx.createBiquadFilter();
    this.activityFilter.type = 'bandpass';

    source.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    source.connect(this.activityFilter);
    this.activityFilter.connect(this.activityGain);
    this.activityGain.connect(this.master);
    source.start();
  }

  public playChime(pitch = 660): void {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx || !this.master) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playSnowPop(): void {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx || !this.master) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public updateActivity(rolling: boolean, plowing: boolean, dt: number, windStrength: number): void {
    if (!this.enabled || !this.ctx || !this.activityGain || !this.activityFilter) return;
    if (Math.abs(windStrength) >= 6 && (this.rustleIn -= dt) <= 0) {
      this.playSnowFall(true);
      this.rustleIn = 11 + Math.random() * 12;
    }
    const activity = rolling ? 2 : plowing ? 1 : 0;
    if (activity === this.activity) return;
    this.activity = activity;
    const now = this.ctx.currentTime;
    this.activityFilter.frequency.setTargetAtTime(rolling ? 590 : 155, now, .22);
    this.activityGain.gain.setTargetAtTime(rolling ? .072 : plowing ? .11 : 0, now, .16);
  }

  public playSnowFall(rustle = false): void {
    if (!this.enabled || !this.ctx || !this.noise || !this.master) return;
    const now = this.ctx.currentTime;
    const sound = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    sound.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = rustle ? 1150 : 520;
    const duration = rustle ? .52 : .31;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(rustle ? .23 : .17, now + .055);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    sound.connect(filter); filter.connect(gain); gain.connect(this.master);
    sound.start(now, .2, duration);
  }

  public playTrainWhistle(): void {
    this.playTone(349, .56, .6, .046);
    this.playTone(466, .58, .66, .027);
  }

  public playSleighBells(): void {
    this.playTone(1047, 0, .22, .045);
    this.playTone(1319, .19, .22, .031);
    this.playTone(880, .37, .34, .028);
  }

  private playTone(pitch: number, delay: number, duration: number, level: number): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const start = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.frequency.setValueAtTime(pitch, start);
    oscillator.frequency.linearRampToValueAtTime(pitch * .98, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + .05);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(this.master);
    oscillator.start(start); oscillator.stop(start + duration);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.noise = null;
      this.master = null;
      this.windGain = this.activityGain = null;
      this.windFilter = this.activityFilter = null;
    }
  }
}
