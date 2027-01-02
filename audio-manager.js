const STORAGE_KEY = 'dobble_sound';

export const AudioManager = {
  enabled: true,
  ctx: null,

  init() {
    // The campaign is a page of its own and must be silent too
    this.enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.enabled = false;
    }
  },

  setEnabled(isEnabled) {
    this.enabled = isEnabled;
    localStorage.setItem(STORAGE_KEY, isEnabled ? 'on' : 'off');
  },

  resume() {
    // On an iPhone it may also be 'interrupted', for example by a call
    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume();
    }
  },

  // A short burst of noise through a filter that slides between two frequencies
  playNoise({ from, to, duration, volume, startsAt = this.ctx.currentTime }) {
    const { sampleRate } = this.ctx;
    const buffer = this.ctx.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, startsAt);
    filter.frequency.exponentialRampToValueAtTime(to, startsAt + duration);
    gain.gain.setValueAtTime(0.001, startsAt);
    gain.gain.exponentialRampToValueAtTime(volume, startsAt + duration * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, startsAt + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(startsAt);
  },

  play(type) {
    if (!this.enabled || !this.ctx) return;
    this.resume();

    if (type === 'correct') {
      const popOsc = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      popOsc.type = 'sine';
      popOsc.connect(popGain);
      popGain.connect(this.ctx.destination);

      popOsc.frequency.setValueAtTime(720, this.ctx.currentTime);
      popOsc.frequency.exponentialRampToValueAtTime(
        180,
        this.ctx.currentTime + 0.09,
      );
      popGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      popGain.gain.exponentialRampToValueAtTime(
        0.2,
        this.ctx.currentTime + 0.01,
      );
      popGain.gain.exponentialRampToValueAtTime(
        0.001,
        this.ctx.currentTime + 0.11,
      );

      const sparkleOsc = this.ctx.createOscillator();
      const sparkleGain = this.ctx.createGain();
      sparkleOsc.type = 'triangle';
      sparkleOsc.connect(sparkleGain);
      sparkleGain.connect(this.ctx.destination);
      sparkleOsc.frequency.setValueAtTime(980, this.ctx.currentTime + 0.02);
      sparkleOsc.frequency.exponentialRampToValueAtTime(
        620,
        this.ctx.currentTime + 0.09,
      );
      sparkleGain.gain.setValueAtTime(0.001, this.ctx.currentTime + 0.02);
      sparkleGain.gain.exponentialRampToValueAtTime(
        0.08,
        this.ctx.currentTime + 0.04,
      );
      sparkleGain.gain.exponentialRampToValueAtTime(
        0.001,
        this.ctx.currentTime + 0.1,
      );

      popOsc.start(this.ctx.currentTime);
      popOsc.stop(this.ctx.currentTime + 0.12);
      sparkleOsc.start(this.ctx.currentTime + 0.02);
      sparkleOsc.stop(this.ctx.currentTime + 0.1);
    } else if (type === 'wrong') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(170, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        95,
        this.ctx.currentTime + 0.18,
      );
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.2, this.ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.22);
    } else if (type === 'coin') {
      [988, 1319].forEach((freq, i) => {
        const startsAt = this.ctx.currentTime + i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.setValueAtTime(freq, startsAt);
        gain.gain.setValueAtTime(0.001, startsAt);
        gain.gain.exponentialRampToValueAtTime(0.16, startsAt + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, startsAt + 0.28);
        osc.start(startsAt);
        osc.stop(startsAt + 0.3);
      });
    } else if (type === 'hit' || type === 'hurt') {
      // hit: my blow at the rival, a smack. hurt: his blow at me, lower and longer
      const isHit = type === 'hit';
      const startsAt = this.ctx.currentTime + (isHit ? 0.07 : 0); // after the pop of the pair
      const duration = isHit ? 0.14 : 0.26;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isHit ? 'triangle' : 'sawtooth';
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.frequency.setValueAtTime(isHit ? 340 : 210, startsAt);
      osc.frequency.exponentialRampToValueAtTime(isHit ? 90 : 70, startsAt + duration);
      gain.gain.setValueAtTime(0.001, startsAt);
      gain.gain.exponentialRampToValueAtTime(isHit ? 0.32 : 0.16, startsAt + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, startsAt + duration);
      osc.start(startsAt);
      osc.stop(startsAt + duration + 0.02);
      this.playNoise({
        from: isHit ? 2400 : 900,
        to: isHit ? 500 : 250,
        duration: isHit ? 0.09 : 0.18,
        volume: isHit ? 0.35 : 0.3,
        startsAt,
      });
    } else if (type === 'boost') {
      // Softly goes up: the rival has got stronger
      [220, 294, 392].forEach((freq, i) => {
        const startsAt = this.ctx.currentTime + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.setValueAtTime(freq, startsAt);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, startsAt + 0.16);
        gain.gain.setValueAtTime(0.001, startsAt);
        gain.gain.exponentialRampToValueAtTime(0.18, startsAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startsAt + 0.2);
        osc.start(startsAt);
        osc.stop(startsAt + 0.22);
      });
    } else if (type === 'break') {
      // A life is lost: two soft pops, the second one is lower
      [520, 300].forEach((freq, i) => {
        const startsAt = this.ctx.currentTime + i * 0.1;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.setValueAtTime(freq, startsAt);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, startsAt + 0.16);
        gain.gain.setValueAtTime(0.001, startsAt);
        gain.gain.exponentialRampToValueAtTime(0.22, startsAt + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, startsAt + 0.2);
        osc.start(startsAt);
        osc.stop(startsAt + 0.22);
      });
    } else if (type === 'throw') {
      this.playNoise({ from: 500, to: 2600, duration: 0.34, volume: 0.5 });
    } else if (type === 'step') {
      // A soft thud of a landing, every one is a little different
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const freq = 230 + Math.random() * 50;
      osc.type = 'triangle';
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.4, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, this.ctx.currentTime + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.11);
      this.playNoise({ from: 900, to: 400, duration: 0.05, volume: 0.15 });
    } else if (type === 'click') {
      // Hardly heard: it only answers the finger
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.frequency.setValueAtTime(680, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(380, this.ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.07, this.ctx.currentTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.045);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.05);
    } else if (type === 'tick') {
      // A quiet wooden knock: the roulette of the chest changes the symbol
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.frequency.setValueAtTime(430, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(190, this.ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.14, this.ctx.currentTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.08);
    } else if (type === 'defeat') {
      // Goes down and sags at the end, unlike the fanfare of a victory
      [392, 349, 311, 233].forEach((freq, i, notes) => {
        const isLast = i === notes.length - 1;
        const startsAt = this.ctx.currentTime + i * 0.2;
        const endsAt = startsAt + (isLast ? 0.9 : 0.26);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.setValueAtTime(freq, startsAt);
        osc.frequency.exponentialRampToValueAtTime(freq * (isLast ? 0.7 : 0.96), endsAt);
        gain.gain.setValueAtTime(0.001, startsAt);
        gain.gain.exponentialRampToValueAtTime(0.2, startsAt + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, endsAt);
        osc.start(startsAt);
        osc.stop(endsAt + 0.02);
      });
    } else if (type === 'gameover') {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.connect(g);
        g.connect(this.ctx.destination);
        o.frequency.setValueAtTime(freq, this.ctx.currentTime + i * 0.15);
        g.gain.setValueAtTime(0.12, this.ctx.currentTime + i * 0.15);
        g.gain.exponentialRampToValueAtTime(
          0.001,
          this.ctx.currentTime + i * 0.15 + 0.3,
        );
        o.start(this.ctx.currentTime + i * 0.15);
        o.stop(this.ctx.currentTime + i * 0.15 + 0.3);
      });
    }
  },

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  },
};
