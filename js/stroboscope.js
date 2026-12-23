/* =========================================================
   CHAMELEON STROBOSCOPE — Stroboscope Flash Controller
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class Stroboscope {
    constructor() {
      this.cooldown = 0;
      this.cooldownDuration = 1.05;
      this.flashTimer = 0;
      this.flashDuration = 0.28;
      this.flashRadius = 290;
      this.activePigment = "red";

      // Oscillating frequency phase (0..1) for rhythm bonus timing
      this.freqPhase = 0;
      this.freqSpeed = 0.85;
      this.syncMin = 0.36;
      this.syncMax = 0.64;

      this.pulses = [];
      this.totalFlashes = 0;
    }

    configure(opts) {
      if (!opts) return;
      if (opts.cooldownDuration) this.cooldownDuration = opts.cooldownDuration;
      if (opts.flashRadius) this.flashRadius = opts.flashRadius;
      if (opts.freqSpeed) this.freqSpeed = opts.freqSpeed;
    }

    reset() {
      this.cooldown = 0;
      this.flashTimer = 0;
      this.pulses.length = 0;
      this.freqPhase = 0;
    }

    isReady() {
      return this.cooldown <= 0;
    }

    getCooldownProgress() {
      if (this.cooldownDuration <= 0) return 1;
      return CS.clamp(1 - this.cooldown / this.cooldownDuration, 0, 1);
    }

    getFrequencyNeedle() {
      // Smooth triangle/sine oscillation 0..1
      return 0.5 + 0.5 * Math.sin(this.freqPhase * Math.PI * 2);
    }

    isInFrequencySync() {
      const needle = this.getFrequencyNeedle();
      return needle >= this.syncMin && needle <= this.syncMax;
    }

    trigger(x, y, pigment) {
      if (!this.isReady()) return null;

      this.cooldown = this.cooldownDuration;
      this.flashTimer = this.flashDuration;
      this.activePigment = pigment;
      this.totalFlashes += 1;

      const freqBonus = this.isInFrequencySync();
      const pulse = {
        x,
        y,
        r: 18,
        maxR: this.flashRadius * (freqBonus ? 1.15 : 1.0),
        life: 0.42,
        maxLife: 0.42,
        pigment,
        color: (CS.PIGMENTS[pigment] || CS.PIGMENTS.neutral).hex,
        freqBonus,
      };
      this.pulses.push(pulse);
      return pulse;
    }

    emitNodePulse(x, y, pigment, radius) {
      const p = CS.PIGMENTS[pigment] || CS.PIGMENTS.neutral;
      this.pulses.push({
        x,
        y,
        r: 10,
        maxR: radius || 150,
        life: 0.36,
        maxLife: 0.36,
        pigment,
        color: p.bright,
        freqBonus: false,
      });
    }

    update(dt) {
      if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);

      this.freqPhase = (this.freqPhase + dt * this.freqSpeed) % 1;

      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const p = this.pulses[i];
        p.life -= dt;
        const progress = 1 - Math.max(0, p.life / p.maxLife);
        p.r = CS.lerp(14, p.maxR, 1 - Math.pow(1 - progress, 3));
        if (p.life <= 0) this.pulses.splice(i, 1);
      }
    }

    render(ctx) {
      // Expanding strobe rings
      ctx.save();
      for (const p of this.pulses) {
        const alpha = Math.max(0, p.life / p.maxLife);

        ctx.strokeStyle = p.color;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 4 + alpha * 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = alpha * 0.5;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, p.r - 12), 0, Math.PI * 2);
        ctx.stroke();

        const fill = ctx.createRadialGradient(p.x, p.y, Math.max(1, p.r * 0.65), p.x, p.y, p.r);
        fill.addColorStop(0, "rgba(255,255,255,0)");
        fill.addColorStop(1, p.color);
        ctx.globalAlpha = alpha * 0.14;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle screen-wide camera strobe wash
      if (this.flashTimer > 0) {
        const alpha = (this.flashTimer / this.flashDuration) * 0.22;
        const col = (CS.PIGMENTS[this.activePigment] || CS.PIGMENTS.neutral).hex;
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, CS.WIDTH, CS.HEIGHT);
        ctx.restore();
      }
    }
  }

  CS.Stroboscope = Stroboscope;
})();
