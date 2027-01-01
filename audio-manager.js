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
