/* =========================================================
   CHAMELEON STROBOSCOPE — Camouflage Predator Eye System
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class PredatorEye {
    constructor(opts) {
      this.id = opts.id;
      this.x = opts.x;
      this.y = opts.y;
      this.pigment = opts.pigment || "red";
      this.pigmentCycle = opts.pigmentCycle || null; // e.g. ["red", "blue", "green"]
      this.cycleInterval = opts.cycleInterval || 7;
      this.cycleTimer = 0;

      this.passive = Boolean(opts.passive); // True in Level 1 for calm atmosphere
      this.range = opts.range || 190;
      this.baseAngle = opts.baseAngle !== undefined ? opts.baseAngle : Math.PI / 2;
      this.lookAngle = this.baseAngle;
      this.sweepAmp = opts.sweepAmp || 0.48;
      this.sweepSpeed = opts.sweepSpeed || 0.85;
      this.fov = opts.fov || 0.72; // Full cone angle in radians

      this.blinkTimer = 1.5 + Math.random() * 3.5;
      this.isBlinking = false;
      this.blinkDuration = 0;
      this.visibility = 0.35;

      this.awareness = 0; // 0..1
      this.awarenessRate = opts.awarenessRate || 0.58;
      this.decayRate = opts.decayRate || 0.45;
      this.stunTimer = 0;
      this.strikeCooldown = 0;
      this.camouflaged = false;
      this.seeingPlayer = false;
    }

    reset() {
      this.awareness = 0;
      this.stunTimer = 0;
      this.strikeCooldown = 0;
      this.cycleTimer = 0;
      this.seeingPlayer = false;
      this.camouflaged = false;
    }

    dazzle(duration) {
      this.stunTimer = Math.max(this.stunTimer, duration || 3.2);
      this.awareness = Math.max(0, this.awareness - 0.5);
      this.visibility = 1;
    }

    update(dt, elapsed) {
      // Optional pigment shifting in advanced levels
      if (this.pigmentCycle && this.pigmentCycle.length > 1) {
        this.cycleTimer += dt;
        if (this.cycleTimer >= this.cycleInterval) {
          this.cycleTimer -= this.cycleInterval;
          const idx = (this.pigmentCycle.indexOf(this.pigment) + 1) % this.pigmentCycle.length;
          this.pigment = this.pigmentCycle[idx];
        }
      }

      if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.strikeCooldown > 0) this.strikeCooldown = Math.max(0, this.strikeCooldown - dt);

      // Natural blinking rhythm
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = true;
        this.blinkDuration = 0.16;
        this.blinkTimer = 2.6 + Math.random() * 4.0;
      }
      if (this.isBlinking) {
        this.blinkDuration -= dt;
        if (this.blinkDuration <= 0) this.isBlinking = false;
      }

      // Sweep gaze when not locked onto player
      if (!this.seeingPlayer && this.stunTimer <= 0) {
        this.lookAngle = this.baseAngle + Math.sin(elapsed * this.sweepSpeed + this.x * 0.01) * this.sweepAmp;
      }
    }

    render(ctx, elapsed) {
      const p = CS.PIGMENTS[this.pigment] || CS.PIGMENTS.red;
      const eyeColor = this.stunTimer > 0 ? "#00f5d4" : p.hex;
      const openFactor = this.isBlinking ? 0.1 : 1;

      ctx.save();
      ctx.translate(this.x, this.y);

      // Dark jungle bush camouflage tuft behind the eyes
      ctx.fillStyle = "rgba(2, 16, 12, 0.88)";
      ctx.beginPath();
      ctx.arc(-14, 2, 18, 0, Math.PI * 2);
      ctx.arc(14, 2, 18, 0, Math.PI * 2);
      ctx.arc(0, -6, 20, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glowing halo when active or dazzled
      ctx.globalAlpha = this.passive
        ? 0.25 + 0.15 * Math.sin(elapsed * 2.2)
        : Math.max(0.28, this.visibility);

      // Eye pair
      const eyeOffsets = [-11, 11];
      for (const ox of eyeOffsets) {
        ctx.save();
        ctx.translate(ox, 0);

        // Outer eye sclera glow
        ctx.fillStyle = "#08040a";
        ctx.strokeStyle = eyeColor;
        ctx.lineWidth = this.awareness > 0.25 ? 2.4 : 1.5;
        ctx.shadowColor = eyeColor;
        ctx.shadowBlur = this.stunTimer > 0 ? 18 : 8 + this.awareness * 18;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, Math.max(1.2, 5.2 * openFactor), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Iris
        if (!this.isBlinking) {
          const px = Math.cos(this.lookAngle) * 2.6;
          const py = Math.sin(this.lookAngle) * 1.6;
          ctx.fillStyle = this.awareness > 0.65 ? "#ff1744" : eyeColor;
          ctx.beginPath();
          ctx.arc(px, py, 3.6, 0, Math.PI * 2);
          ctx.fill();

          // Sharp vertical slit pupil
          ctx.fillStyle = "#020605";
          ctx.beginPath();
          ctx.ellipse(px, py, this.stunTimer > 0 ? 2.4 : 1.1, 3.4, 0, 0, Math.PI * 2);
          ctx.fill();

          // Glint
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(px - 1.2, py - 1.3, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      // Stun stars indicator when dazzled by stroboscope flash
      if (this.stunTimer > 0) {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = "#00f5d4";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, elapsed * 3, elapsed * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#00f5d4";
        ctx.font = "700 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("DAZZLED", 0, -24);
      }

      ctx.restore();
    }
  }

  CS.PredatorEye = PredatorEye;
})();
