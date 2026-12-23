/* =========================================================
   CHAMELEON STROBOSCOPE — Procedural Web Audio Engine
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class AudioManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (this.muted) return;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch (_err) {
        // Ignore restricted autoplay contexts
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted) this.unlock();
      return this.muted;
    }

    _tone(freqStart, freqEnd, duration, type, volume, delay) {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playPigmentShift(color) {
      this.unlock();
      const map = { red: 392, green: 523.25, blue: 659.25 };
      const base = map[color] || 440;
      this._tone(base, base * 1.18, 0.11, "triangle", 0.1);
    }

    playStrobeFlash(color, bonus) {
      this.unlock();
      const base = color === "red" ? 680 : color === "green" ? 820 : 960;
      this._tone(base, 180, 0.19, "sawtooth", bonus ? 0.1 : 0.075);
      if (bonus) {
        this._tone(1046.5, 1318.5, 0.16, "sine", 0.09, 0.04);
      }
    }

    playGearSync(perfect) {
      this.unlock();
      if (perfect) {
        this._tone(523.25, 523.25, 0.24, "triangle", 0.11, 0);
        this._tone(659.25, 659.25, 0.24, "triangle", 0.1, 0.04);
        this._tone(783.99, 1046.5, 0.3, "sine", 0.11, 0.08);
      } else {
        this._tone(440, 587.33, 0.2, "triangle", 0.1);
      }
    }

    playNodeActivate() {
      this.unlock();
      this._tone(587.33, 880, 0.18, "sine", 0.11, 0);
      this._tone(880, 1174.66, 0.24, "triangle", 0.1, 0.08);
    }

    playMismatch() {
      this.unlock();
      this._tone(190, 120, 0.16, "square", 0.065);
    }

    playTideShift() {
      this.unlock();
      this._tone(150, 290, 0.32, "sine", 0.09, 0);
      this._tone(290, 140, 0.32, "sine", 0.07, 0.24);
    }

    playHit() {
      this.unlock();
      this._tone(220, 62, 0.32, "sawtooth", 0.14);
      this._tone(140, 55, 0.26, "square", 0.09, 0.05);
    }

    playLevelComplete() {
      this.unlock();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this._tone(n, n, 0.26, "triangle", 0.11, i * 0.085);
      });
    }

    playVictory() {
      this.unlock();
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1174.66, 1567.98];
      notes.forEach((n, i) => {
        this._tone(n, n, 0.34, "triangle", 0.11, i * 0.095);
      });
    }

    playGameOver() {
      this.unlock();
      const notes = [392, 329.63, 261.63, 196];
      notes.forEach((n, i) => {
        this._tone(n, n * 0.96, 0.32, "sawtooth", 0.08, i * 0.12);
      });
    }
  }

  CS.AudioManager = AudioManager;
})();
