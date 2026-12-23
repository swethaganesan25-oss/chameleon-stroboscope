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

    evaluateGearSync(gear, pulse) {
      if (!gear || !pulse) return { status: "none", error: Math.PI };

      const d = CS.dist(pulse.x, pulse.y, gear.x, gear.y);
      if (d > pulse.maxR + gear.radius * 0.65) {
        return { status: "out_of_range", error: Math.PI };
      }

      if (gear.pigment && gear.pigment !== "neutral" && pulse.pigment !== gear.pigment) {
        return { status: "wrong_pigment", required: gear.pigment, error: Math.PI };
      }

      // Compute angular distance from safe boarding alignment
      const error = gear.getAlignmentError ? gear.getAlignmentError() : Math.abs(CS.normalizeAngle(gear.angle - (gear.targetAngle || 0)));
      const perfectWindow = (gear.safeArc || 0.55) * (pulse.freqBonus ? 1.25 : 1.0);
      const nearWindow = perfectWindow * 1.95;

      if (error <= perfectWindow) {
        return {
          status: "perfect_sync",
          error,
          freqBonus: pulse.freqBonus,
          freezeBonus: pulse.freqBonus ? 1.45 : 1.0,
        };
      }

      if (error <= nearWindow) {
        return {
          status: "near_sync",
          error,
          freqBonus: pulse.freqBonus,
          freezeBonus: pulse.freqBonus ? 0.95 : 0.72,
        };
      }

      return { status: "off_timing", error };
    }

    evaluateNodeActivation(node, pulse) {
      if (!node || !pulse) return false;
      const d = CS.dist(pulse.x, pulse.y, node.x, node.y);
      if (d > pulse.maxR + (node.radius || 22)) return false;
      if (node.pigment !== "neutral" && node.pigment !== pulse.pigment) return false;
      return true;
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

  class StrobeNode {
    constructor(opts) {
      this.id = opts.id;
      this.x = opts.x;
      this.y = opts.y;
      this.radius = opts.radius || 20;
      this.pigment = opts.pigment || "red";
      this.linkedGearIds = opts.linkedGearIds || [];
      this.linkedVineIds = opts.linkedVineIds || [];
      this.active = Boolean(opts.active);
      this.chargeTimer = this.active ? 999 : 0;
      this.permanent = opts.permanent !== false;
      this.pulseAnim = 0;
      this.label = opts.label || "";
    }

    activate(duration) {
      const wasActive = this.active;
      this.active = true;
      this.chargeTimer = this.permanent ? 999 : duration || 8;
      this.pulseAnim = 1;
      return !wasActive;
    }

    update(dt) {
      if (this.pulseAnim > 0) this.pulseAnim = Math.max(0, this.pulseAnim - dt * 2.2);
      if (this.active && !this.permanent) {
        this.chargeTimer -= dt;
        if (this.chargeTimer <= 0) {
          this.active = false;
          this.chargeTimer = 0;
        }
      }
    }

    render(ctx, elapsed) {
      const p = CS.PIGMENTS[this.pigment] || CS.PIGMENTS.neutral;
      ctx.save();
      ctx.translate(this.x, this.y);

      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5);

      // Outer halo ring
      ctx.strokeStyle = p.hex;
      ctx.globalAlpha = this.active ? 0.9 : 0.4 + pulse * 0.25;
      ctx.lineWidth = this.active ? 3.2 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 7 + this.pulseAnim * 12 + (this.active ? 2 : 0), 0, Math.PI * 2);
      ctx.stroke();

      // Base stone pedestal
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#062119";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // Crystal core diamond
      ctx.save();
      ctx.rotate(elapsed * (this.active ? 1.8 : 0.4));
      ctx.fillStyle = this.active ? p.bright : p.dark;
      ctx.strokeStyle = p.hex;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = p.hex;
      ctx.shadowBlur = this.active ? 22 : 8;
      ctx.beginPath();
      const s = this.radius * 0.62;
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Center sparkle when active
      if (this.active) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 4.2 + pulse * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.label) {
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = this.active ? "#ffffff" : p.bright;
        ctx.fillText(this.label, 0, this.radius + 22);
      }

      ctx.restore();
    }
  }

  CS.Stroboscope = Stroboscope;
  CS.StrobeNode = StrobeNode;
})();
