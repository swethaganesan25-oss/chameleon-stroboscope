/* =========================================================
   CHAMELEON STROBOSCOPE — Animated Rotating Gear System
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class Gear {
    constructor(opts) {
      this.id = opts.id;
      this.x = opts.x;
      this.y = opts.y;
      this.radius = opts.radius || 76;
      this.teeth = opts.teeth || 16;
      this.pigment = opts.pigment || "red";

      this.angle = opts.initialAngle || 0;
      this.targetAngle = opts.targetAngle !== undefined ? opts.targetAngle : 0; // Horizontal bridge by default
      this.baseSpeed = opts.speed !== undefined ? opts.speed : 0.9;
      this.direction = opts.direction || 1;
      this.affectedByTide = Boolean(opts.affectedByTide);

      this.safeArc = opts.safeArc || 0.42; // Tolerance radians for sync freeze
      this.bridgeHalfWidth = opts.bridgeHalfWidth || 26;
      this.linkedGearIds = opts.linkedGearIds || [];

      this.frozen = false;
      this.freezeTimer = 0;
      this.freezeDuration = opts.freezeDuration || 5.2;
      this.slowTimer = 0;
      this.syncFlash = 0;
      this.mismatchFlash = 0;
      this.tideSpinFactor = 1;
    }

    reset() {
      this.frozen = false;
      this.freezeTimer = 0;
      this.slowTimer = 0;
      this.syncFlash = 0;
      this.mismatchFlash = 0;
      this.tideSpinFactor = 1;
    }

    setTideDirection(tideDir) {
      if (this.affectedByTide) {
        this.tideSpinFactor = tideDir >= 0 ? 1 : -1;
      } else {
        this.tideSpinFactor = 1;
      }
    }

    update(dt) {
      if (this.syncFlash > 0) this.syncFlash = Math.max(0, this.syncFlash - dt * 2.4);
      if (this.mismatchFlash > 0) this.mismatchFlash = Math.max(0, this.mismatchFlash - dt * 2.8);

      if (this.frozen) {
        this.freezeTimer -= dt;
        if (this.freezeTimer <= 0) {
          this.frozen = false;
          this.freezeTimer = 0;
        }
        // Softly settle onto exact target alignment while frozen
        const snapDiff = this._bidirectionalDiff(this.angle, this.targetAngle);
        this.angle -= snapDiff * Math.min(1, dt * 12);
        return;
      }

      let speedMult = 1;
      if (this.slowTimer > 0) {
        this.slowTimer = Math.max(0, this.slowTimer - dt);
        speedMult = 0.35;
      }

      this.angle += this.baseSpeed * this.direction * this.tideSpinFactor * speedMult * dt;
    }

    _bidirectionalDiff(angle, target) {
      // Because a straight bridge deck aligns at both target and target + PI
      const d1 = CS.normalizeAngle(angle - target);
      const d2 = CS.normalizeAngle(angle - (target + Math.PI));
      return Math.abs(d1) <= Math.abs(d2) ? d1 : d2;
    }

    getAlignmentError() {
      return Math.abs(this._bidirectionalDiff(this.angle, this.targetAngle));
    }

    isAligned(extraTolerance) {
      return this.getAlignmentError() <= this.safeArc + (extraTolerance || 0);
    }

    freeze(durationMultiplier) {
      const mult = durationMultiplier || 1;
      const wasFrozen = this.frozen;
      this.frozen = true;
      this.freezeTimer = this.freezeDuration * mult;
      this.slowTimer = 0;
      this.syncFlash = 1;
      // Snap cleanly onto closest safe boarding alignment
      const diff = this._bidirectionalDiff(this.angle, this.targetAngle);
      this.angle -= diff;
      return !wasFrozen;
    }

    slowDown(duration) {
      if (this.frozen) return;
      this.slowTimer = Math.max(this.slowTimer, duration || 1.4);
      this.syncFlash = 0.4;
    }

    triggerMismatch() {
      this.mismatchFlash = 1;
    }

    /**
     * Tests whether the player stands safely on the boarding bridge deck,
     * hits the spinning gear hazards, or is outside the gear footprint.
     */
    evaluatePlayer(player) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > this.radius + 6) {
        return "outside";
      }

      // Transform player into gear-local rotated coordinate frame
      const cos = Math.cos(-this.angle);
      const sin = Math.sin(-this.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      const onDeck = Math.abs(lx) <= this.radius + 6 && Math.abs(ly) <= this.bridgeHalfWidth + 4;
      if (onDeck) {
        // Safe if frozen OR currently well-aligned through the boarding gap
        if (this.frozen || this.isAligned(0.14)) {
          return "safe_deck";
        }
        return "hazard_moving";
      }

      // Inside gear disk outside the safe boarding corridor = spinning hazard spokes
      if (d < this.radius - 4) {
        return "hazard_tooth";
      }
      return "outside";
    }

    render(ctx, elapsed) {
      const p = CS.PIGMENTS[this.pigment] || CS.PIGMENTS.neutral;
      const aligned = this.frozen || this.isAligned(0.06);

      ctx.save();
      ctx.translate(this.x, this.y);

      // Underwater gear pit shadow
      const pit = ctx.createRadialGradient(0, 0, this.radius * 0.4, 0, 0, this.radius + 26);
      pit.addColorStop(0, "rgba(0, 0, 0, 0.72)");
      pit.addColorStop(0.78, "rgba(2, 16, 12, 0.55)");
      pit.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = pit;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 26, 0, Math.PI * 2);
      ctx.fill();

      // Fixed docking pier brackets showing the target boarding alignment
      for (const side of [0, Math.PI]) {
        const a = this.targetAngle + side;
        const bx = Math.cos(a) * (this.radius + 14);
        const by = Math.sin(a) * (this.radius + 14);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + Math.PI);
        ctx.fillStyle = aligned ? "#00f5d4" : p.hex;
        ctx.shadowColor = aligned ? "#00f5d4" : p.hex;
        ctx.shadowBlur = aligned ? 16 : 6;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -9);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Rotating gear body
      ctx.save();
      ctx.rotate(this.angle);

      // Gear teeth
      const outerR = this.radius + 10;
      const innerR = this.radius - 2;
      const toothStep = (Math.PI * 2) / this.teeth;

      ctx.beginPath();
      for (let i = 0; i < this.teeth; i++) {
        const a0 = i * toothStep;
        const a1 = a0 + toothStep * 0.22;
        const a2 = a0 + toothStep * 0.52;
        const a3 = a0 + toothStep * 0.74;
        if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();

      const rimGrad = ctx.createRadialGradient(0, 0, this.radius * 0.3, 0, 0, outerR);
      rimGrad.addColorStop(0, "#0b2e24");
      rimGrad.addColorStop(0.7, "#113d32");
      rimGrad.addColorStop(1, "#072019");
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = this.frozen ? "#00f5d4" : p.hex;
      ctx.stroke();

      // Inner dark mechanical recess
      ctx.fillStyle = "#041611";
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 11, 0, Math.PI * 2);
      ctx.fill();

      // Hazard spokes / glowing warning quadrants perpendicular to safe deck
      for (const hSide of [Math.PI / 2, -Math.PI / 2]) {
        ctx.save();
        ctx.rotate(hSide);
        ctx.fillStyle = this.frozen ? "rgba(0, 245, 212, 0.12)" : "rgba(255, 51, 102, 0.2)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, this.radius - 12, -0.58, 0.58);
        ctx.closePath();
        ctx.fill();

        // Spoke bar
        ctx.strokeStyle = this.frozen ? "rgba(158, 200, 184, 0.35)" : "rgba(241, 91, 181, 0.72)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(this.radius - 12, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Safe boarding bridge deck spanning across the gear
      const deckLen = this.radius + 4;
      const hw = this.bridgeHalfWidth;
      ctx.fillStyle = this.frozen ? "#0f4c3f" : "#0b3a2f";
      ctx.strokeStyle = this.frozen ? "#00f5d4" : aligned ? "#69f0ae" : p.bright;
      ctx.lineWidth = this.frozen ? 3.5 : 2.6;
      ctx.shadowColor = this.frozen ? "#00f5d4" : p.hex;
      ctx.shadowBlur = this.frozen ? 18 : aligned ? 14 : 6;
      ctx.beginPath();
      ctx.roundRect(-deckLen, -hw, deckLen * 2, hw * 2, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Glowing boarding lane stripes
      ctx.strokeStyle = this.frozen ? "rgba(0, 245, 212, 0.75)" : "rgba(236, 253, 245, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(-deckLen + 10, 0);
      ctx.lineTo(deckLen - 10, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pigment hub core
      ctx.fillStyle = this.frozen ? "#00f5d4" : p.hex;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#041510";
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore(); // end gear rotation

      // Pigment outer indicator ring (shows required strobe color)
      ctx.strokeStyle = p.hex;
      ctx.globalAlpha = this.frozen ? 0.3 : aligned ? 0.9 : 0.45;
      ctx.lineWidth = aligned ? 3.2 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Freeze lock countdown arc
      if (this.frozen && this.freezeDuration > 0) {
        const frac = CS.clamp(this.freezeTimer / this.freezeDuration, 0, 1);
        ctx.strokeStyle = "#00f5d4";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.shadowColor = "#00f5d4";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Sync success or pigment mismatch ring flash
      if (this.syncFlash > 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = this.syncFlash * 0.9;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 18 + (1 - this.syncFlash) * 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (this.mismatchFlash > 0) {
        ctx.strokeStyle = "#ff3366";
        ctx.globalAlpha = this.mismatchFlash * 0.9;
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Tide-affected subtle ripple icon
      if (this.affectedByTide && !this.frozen) {
        ctx.save();
        ctx.fillStyle = this.tideSpinFactor >= 0 ? "#00bbf9" : "#f15bb5";
        ctx.globalAlpha = 0.72 + 0.2 * Math.sin(elapsed * 4);
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(this.tideSpinFactor >= 0 ? "↻ TIDAL" : "↺ TIDAL", 0, this.radius + 33);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  CS.Gear = Gear;
})();
