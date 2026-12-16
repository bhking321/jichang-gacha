/**
 * [soundEngine.js]
 * Web Audio API 기반 카드팩 개봉음 및 등급별 팡파르 합성 엔진
 *  - 모든 소리는 마스터 게인 -> 컴프레서를 거치며, 효과음 음량 슬라이더(setVolume)로 조절
 *  - 음량 0 = 음소거
 *  - iOS Safari 백그라운드 전환 후 'interrupted' 상태 자동 복구 지원
 */
const SFX_KEY = 'jichang_sfx_volume_v1';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.lastCrinkleTime = 0;
    this.master = null;
    this.reverbIn = null;
    this.noiseBuf = null;
    this.lastNonZero = 0.7;

    let saved = 70;
    try {
      const raw = localStorage.getItem(SFX_KEY);
      if (raw !== null && !Number.isNaN(Number(raw))) saved = Number(raw);
    } catch {
      // 무시
    }
    this.sfxVolume = Math.max(0, Math.min(1, saved / 100));
    if (this.sfxVolume > 0) this.lastNonZero = this.sfxVolume;
  }

  /** 음량 0이면 음소거로 취급 */
  get muted() {
    return this.sfxVolume <= 0;
  }

  ensureContext() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.buildMaster();
      }
      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  buildMaster() {
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.85 * this.sfxVolume;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;

    this.master.connect(comp);
    comp.connect(ctx.destination);

    // 합성 리버브
    const len = Math.floor(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;

    this.reverbIn = ctx.createGain();
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    this.reverbIn.connect(conv);
    conv.connect(wet);
    wet.connect(this.master);

    // 공용 화이트 노이즈 버퍼 (3초)
    const nLen = Math.floor(ctx.sampleRate * 3);
    this.noiseBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;
  }

  /** 효과음 음량 설정 (0~100) */
  setVolume(percent) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(percent) / 100));
    if (this.sfxVolume > 0) this.lastNonZero = this.sfxVolume;
    if (this.master) this.master.gain.value = 0.85 * this.sfxVolume;
    try {
      localStorage.setItem(SFX_KEY, String(Math.round(this.sfxVolume * 100)));
    } catch {
      // 무시
    }
  }

  /** 기존 코드 호환용: 음량 0 <-> 직전 음량 전환. 반환값은 음소거 여부 */
  toggleMute() {
    if (this.muted) this.setVolume(this.lastNonZero * 100);
    else this.setVolume(0);
    return this.muted;
  }

  /* ----------------------------------------------------------------------
   * 합성 헬퍼
   * -------------------------------------------------------------------- */
  tone({
    freq,
    freqEnd = null,
    start = 0,
    dur = 0.4,
    type = 'sine',
    gain = 0.1,
    attack = 0.004,
    hold = 0,
    detune = 0,
    filter = null,
    reverb = 0.25
  }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + start;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    if (hold > 0) g.gain.setValueAtTime(gain, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter.type || 'lowpass';
      f.frequency.value = filter.freq;
      f.Q.value = filter.q || 0.7;
      osc.connect(f);
      node = f;
    }

    node.connect(g);
    g.connect(this.master);

    if (reverb > 0) {
      const send = ctx.createGain();
      send.gain.value = reverb;
      g.connect(send);
      send.connect(this.reverbIn);
    }

    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise({
    start = 0,
    dur = 0.3,
    filterType = 'bandpass',
    freq = 2000,
    freqEnd = null,
    q = 1,
    gain = 0.2,
    attack = 0.003,
    reverb = 0.2
  }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + start;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f);
    f.connect(g);
    g.connect(this.master);

    if (reverb > 0) {
      const send = ctx.createGain();
      send.gain.value = reverb;
      g.connect(send);
      send.connect(this.reverbIn);
    }

    src.start(t, Math.random() * 0.2);
    src.stop(t + dur + 0.05);
  }

  bell(freq, start, gain, decay = 1.6, reverb = 0.45) {
    [
      [1, 1],
      [2.76, 0.5],
      [5.4, 0.28],
      [8.93, 0.16]
    ].forEach(([ratio, amp]) => {
      this.tone({
        freq: freq * ratio,
        start,
        dur: decay / (1 + (ratio - 1) * 0.25),
        type: 'sine',
        gain: gain * amp,
        attack: 0.002,
        reverb
      });
    });
  }

  /* ----------------------------------------------------------------------
   * 카드팩 효과음
   * -------------------------------------------------------------------- */

  /** 팩을 드래그하는 동안 나는 짧은 은박 바스락 소리 */
  playFoilCrinkle(intensity = 0.6) {
    if (this.muted || !this.ensureContext()) return;

    const now = this.ctx.currentTime;
    if (now - this.lastCrinkleTime < 0.04) return;
    this.lastCrinkleTime = now;

    const duration = 0.065;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const grain = Math.sin(i * 0.14) > 0.35 ? (Math.random() * 2 - 1) : (Math.random() * 0.25 - 0.125);
      data[i] = grain * Math.exp(-i / (bufferSize * 0.55));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2800 + Math.random() * 2400;
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.48, 0.2 + intensity * 0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
  }

  /**
   * 카드팩 개봉음 (약 1초)
   */
  playPackRip() {
    if (this.muted || !this.ensureContext()) return;

    // 1) 봉인 터짐
    this.noise({ dur: 0.03, filterType: 'highpass', freq: 3500, gain: 0.5, attack: 0.001, reverb: 0.05 });
    this.tone({ freq: 220, freqEnd: 90, dur: 0.06, type: 'triangle', gain: 0.22, reverb: 0.05 });

    // 2) 은박 갈라짐
    const total = 0.62;
    let t = 0.02;
    while (t < total) {
      const p = t / total;
      this.noise({
        start: t,
        dur: 0.012 + Math.random() * 0.022,
        filterType: 'bandpass',
        freq: 2600 + p * 3200 + Math.random() * 2400,
        q: 2.2 + Math.random() * 2,
        gain: (0.16 + Math.random() * 0.2) * (0.7 + p * 0.6),
        attack: 0.0015,
        reverb: 0.06
      });
      t += Math.max(0.006, 0.034 * (1 - p * 0.7)) * (0.55 + Math.random() * 0.9);
    }

    // 3) 포장재 마찰음
    this.noise({
      start: 0.03,
      dur: 0.62,
      filterType: 'bandpass',
      freq: 700,
      freqEnd: 2200,
      q: 0.9,
      gain: 0.14,
      attack: 0.12,
      reverb: 0.08
    });

    // 4) 마지막 스냅 + 공기 빠짐
    const end = total + 0.02;
    this.noise({ start: end, dur: 0.05, filterType: 'bandpass', freq: 5200, q: 1.1, gain: 0.55, attack: 0.001, reverb: 0.1 });
    this.tone({ freq: 160, freqEnd: 55, start: end, dur: 0.14, type: 'sine', gain: 0.3, reverb: 0.05 });
    this.noise({ start: end + 0.01, dur: 0.3, filterType: 'highpass', freq: 3800, freqEnd: 1600, gain: 0.2, attack: 0.01, reverb: 0.25 });

    // 5) 상승 반짝임
    this.tone({ freq: 1400, freqEnd: 3200, start: end + 0.04, dur: 0.28, type: 'sine', gain: 0.045, reverb: 0.5 });
    this.bell(2093, end + 0.1, 0.05, 0.9, 0.5);
  }

  /* ----------------------------------------------------------------------
   * 카드 뒤집기 / 등급별 팡파르
   * -------------------------------------------------------------------- */
  playCardFlip() {
    if (this.muted || !this.ensureContext()) return;
    this.noise({ dur: 0.13, filterType: 'highpass', freq: 1800, freqEnd: 5200, gain: 0.14, reverb: 0.1 });
    this.tone({ freq: 300, freqEnd: 900, dur: 0.09, type: 'triangle', gain: 0.05, reverb: 0.1 });
  }

  playGradeFanfare(grade) {
    if (this.muted || !this.ensureContext()) return;
    this.playCardFlip();

    if (grade === 'MUR') this.playMur();
    else if (grade === 'UR') this.playUr();
    else if (grade === 'SSR') this.playSsr();
    else this.playBasic(grade);
  }

  /** N / R / SR: 가벼운 벨 톤 */
  playBasic(grade) {
    const chords = {
      N: [440, 554.37],
      R: [523.25, 659.25, 783.99],
      SR: [587.33, 739.99, 880, 1174.66]
    };
    const notes = chords[grade] || chords.N;
    notes.forEach((freq, idx) => {
      this.tone({
        freq,
        start: 0.04 + idx * 0.05,
        dur: grade === 'SR' ? 0.55 : 0.4,
        type: grade === 'SR' ? 'triangle' : 'sine',
        gain: grade === 'SR' ? 0.11 : 0.09,
        reverb: grade === 'SR' ? 0.35 : 0.2
      });
    });
    if (grade === 'SR') this.bell(1174.66, 0.18, 0.06, 1.0, 0.4);
  }

  /** SSR: 금빛 벨 + 상승 아르페지오 + 반짝임 (약 1.4초) */
  playSsr() {
    this.noise({ dur: 0.2, filterType: 'bandpass', freq: 1500, freqEnd: 6000, q: 1.2, gain: 0.12, reverb: 0.3 });

    this.bell(783.99, 0.02, 0.16, 1.4);

    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone({
        freq: f,
        start: 0.05 + i * 0.06,
        dur: 0.5,
        type: 'triangle',
        gain: 0.09,
        reverb: 0.35
      });
    });

    [261.63, 329.63, 392].forEach((f) => {
      this.tone({
        freq: f,
        start: 0.04,
        dur: 1.15,
        type: 'sawtooth',
        gain: 0.035,
        attack: 0.05,
        hold: 0.3,
        filter: { type: 'lowpass', freq: 1400, q: 0.8 },
        reverb: 0.35
      });
    });

    for (let i = 0; i < 6; i++) {
      this.tone({
        freq: 2093 + Math.random() * 1400,
        start: 0.2 + Math.random() * 0.7,
        dur: 0.2,
        type: 'sine',
        gain: 0.04,
        reverb: 0.5
      });
    }
  }

  /** UR: 임팩트 + 레이저 스윕 + 파워 코드 + 벨 (약 2초) */
  playUr() {
    this.tone({ freq: 120, freqEnd: 45, dur: 0.45, type: 'sine', gain: 0.5, reverb: 0.1 });
    this.noise({ dur: 0.3, filterType: 'lowpass', freq: 700, freqEnd: 150, gain: 0.35, reverb: 0.15 });

    this.tone({
      freq: 260,
      freqEnd: 2600,
      dur: 0.35,
      type: 'sawtooth',
      gain: 0.07,
      filter: { type: 'lowpass', freq: 3500, q: 1 },
      reverb: 0.3
    });

    [130.81, 196, 261.63, 329.63, 392, 523.25].forEach((f) => {
      this.tone({
        freq: f,
        start: 0.18,
        dur: 1.5,
        type: 'sawtooth',
        gain: 0.045,
        attack: 0.02,
        hold: 0.5,
        filter: { type: 'lowpass', freq: 2200, q: 0.8 },
        reverb: 0.4
      });
    });

    this.bell(1318.5, 0.2, 0.12, 1.8);
    this.bell(1760, 0.32, 0.1, 1.6);

    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone({
        freq: f,
        start: 0.1 + i * 0.055,
        dur: 0.5,
        type: 'triangle',
        gain: 0.08,
        reverb: 0.4
      });
    });

    this.noise({ start: 0.15, dur: 1.2, filterType: 'highpass', freq: 7000, gain: 0.05, reverb: 0.5 });
  }

  /**
   * MUR (약 3초)
   */
  playMur() {
    // 1) 충격
    this.tone({ freq: 95, freqEnd: 34, dur: 0.95, type: 'sine', gain: 0.85, reverb: 0.1 });
    this.tone({ freq: 70, freqEnd: 32, start: 0.3, dur: 0.6, type: 'sine', gain: 0.5, reverb: 0.1 });
    this.noise({ dur: 0.45, filterType: 'lowpass', freq: 900, freqEnd: 120, gain: 0.55, reverb: 0.2 });
    this.noise({ dur: 1.9, filterType: 'highpass', freq: 5200, gain: 0.2, attack: 0.01, reverb: 0.65 });

    // 2) 벨
    this.bell(1046.5, 0.02, 0.2, 2.6);
    this.bell(1568, 0.14, 0.15, 2.4);
    this.bell(2637, 0.28, 0.1, 2.2);

    // 3) 하프 아르페지오
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => {
      this.tone({
        freq: f,
        start: 0.1 + i * 0.065,
        dur: 0.8,
        type: 'triangle',
        gain: 0.1,
        reverb: 0.5
      });
    });

    // 4) 합창 패드 (5음 x 2겹)
    [130.81, 261.63, 392, 523.25, 659.25].forEach((f) => {
      [-7, 7].forEach((d) => {
        this.tone({
          freq: f,
          start: 0.08,
          dur: 2.8,
          type: 'sawtooth',
          gain: 0.028,
          attack: 0.4,
          hold: 1.3,
          detune: d,
          filter: { type: 'lowpass', freq: 1500, q: 0.8 },
          reverb: 0.5
        });
      });
    });

    // 5) 반짝임 소나기
    const sparkleNotes = [2093, 2349, 2637, 3136, 3520, 4186];
    for (let i = 0; i < 14; i++) {
      this.tone({
        freq: sparkleNotes[Math.floor(Math.random() * sparkleNotes.length)],
        start: 0.5 + Math.random() * 1.9,
        dur: 0.22,
        type: 'sine',
        gain: 0.04,
        reverb: 0.5
      });
    }
    this.noise({ start: 1.0, dur: 1.4, filterType: 'bandpass', freq: 9000, q: 0.8, gain: 0.04, reverb: 0.6 });
  }
}

export const soundEngine = new SoundEngine();

// 첫 사용자 입력 때 오디오 컨텍스트/리버브를 미리 생성 (첫 연출 끊김 방지)
['pointerdown', 'keydown'].forEach((evt) => {
  window.addEventListener(evt, () => soundEngine.ensureContext(), { once: true, capture: true });
});