/* =========================================================
   CHAMELEON STROBOSCOPE — Ebb & Flood Tide Current System
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class TideSystem {
    constructor() {
      this.state = "flood"; // "flood" (+1) or "ebb" (-1)
      this.direction = 1;
      this.interval = 10; // seconds per cycle
      this.timer = 0;
      this.strength = 42; // drift px/s on wet bridges
      this.enabled = false;
      this.axis = "vertical"; // "vertical" or "horizontal"
      this.scrollOffset = 0;
      this.warningActive = false;

      this.streamLines = this._createStreamLines(18);
    }

    _createStreamLines(count) {
      const lines = [];
      for (let i = 0; i < count; i++) {
        lines.push({
          u: (i + 0.5) / count,
          phase: Math.random() * 600,
          len: 50 + Math.random() * 90,
          speed: 0.75 + Math.random() * 0.65,
          alpha: 0.08 + Math.random() * 0.14,
        });
      }
      return lines;
    }

    configure(opts) {
      const o = opts || {};
      this.enabled = Boolean(o.enabled);
      this.interval = o.interval || 10;
      this.strength = o.strength !== undefined ? o.strength : 42;
      this.axis = o.axis || "vertical";
      this.state = o.initialState || "flood";
      this.direction = this.state === "flood" ? 1 : -1;
      this.timer = 0;
      this.warningActive = false;
    }

    getDriftVector() {
      if (!this.enabled || this.strength <= 0) return { x: 0, y: 0 };
      if (this.axis === "horizontal") {
        return { x: this.direction * this.strength, y: 0 };
      }
      return { x: 0, y: this.direction * this.strength };
    }

    getProgress() {
      if (!this.enabled || this.interval <= 0) return 0;
      return CS.clamp(this.timer / this.interval, 0, 1);
    }

    update(dt) {
      let reversed = false;
      if (this.enabled && this.interval > 0) {
        this.timer += dt;
        const remaining = this.interval - this.timer;
        this.warningActive = remaining <= 2.2 && remaining > 0;
        if (this.timer >= this.interval) {
          this.timer -= this.interval;
          this.reverse();
          reversed = true;
        }
      } else {
        this.warningActive = false;
      }

      const flowSpeed = this.enabled ? 68 + this.strength * 0.7 : 26;
      this.scrollOffset += dt * flowSpeed * this.direction;
      return reversed;
    }

    reverse() {
      this.state = this.state === "flood" ? "ebb" : "flood";
      this.direction = this.state === "flood" ? 1 : -1;
      this.warningActive = false;
      return this.state;
    }

    getRemainingSeconds() {
      if (!this.enabled || this.interval <= 0) return 0;
      return Math.max(0, this.interval - this.timer);
    }

    getLabel() {
      if (!this.enabled) return "CALM STREAM";
      if (this.axis === "horizontal") {
        return this.direction >= 0 ? "FLOOD →" : "← EBB";
      }
      return this.direction >= 0 ? "FLOOD ↓" : "↑ EBB";
    }

    render(ctx, elapsed) {
      const isFlood = this.direction >= 0;
      const baseColor = isFlood ? "#00bbf9" : "#f15bb5";
      const warnFlicker = this.warningActive ? 0.5 + 0.5 * Math.sin(elapsed * 18) : 0;

      ctx.save();

      // Subtle translucent water tint over chasm
      ctx.fillStyle = isFlood
        ? `rgba(0, 187, 249, ${0.035 + warnFlicker * 0.04})`
        : `rgba(241, 91, 181, ${0.035 + warnFlicker * 0.04})`;
      ctx.fillRect(0, 0, CS.WIDTH, CS.HEIGHT);

      // Animated current stream bands
      ctx.strokeStyle = baseColor;
      ctx.lineCap = "round";
      for (const s of this.streamLines) {
        ctx.globalAlpha = s.alpha * (this.enabled ? 1.2 : 0.65) + warnFlicker * 0.06;
        ctx.lineWidth = this.enabled ? 2.4 : 1.4;
        if (this.axis === "horizontal") {
          const y = s.u * CS.HEIGHT;
          const total = CS.WIDTH + s.len * 2;
          let x = ((this.scrollOffset * s.speed + s.phase) % total + total) % total - s.len;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + s.len, y);
          ctx.stroke();
        } else {
          const x = s.u * CS.WIDTH;
          const total = CS.HEIGHT + s.len * 2;
          let y = ((this.scrollOffset * s.speed + s.phase) % total + total) % total - s.len;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + s.len);
          ctx.stroke();
        }
      }

      // Directional chevron indicators in the river lanes
      const chevronSpacing = 180;
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = this.enabled ? 0.24 + warnFlicker * 0.18 : 0.1;

      if (this.axis === "horizontal") {
        const shift = ((this.scrollOffset * 0.85) % chevronSpacing + chevronSpacing) % chevronSpacing;
        for (let row = 0; row < 4; row++) {
          const cy = 110 + row * 165;
          for (let x = -chevronSpacing + shift; x < CS.WIDTH + chevronSpacing; x += chevronSpacing) {
            ctx.beginPath();
            if (isFlood) {
              ctx.moveTo(x - 10, cy - 11);
              ctx.lineTo(x + 6, cy);
              ctx.lineTo(x - 10, cy + 11);
            } else {
              ctx.moveTo(x + 10, cy - 11);
              ctx.lineTo(x - 6, cy);
              ctx.lineTo(x + 10, cy + 11);
            }
            ctx.stroke();
          }
        }
      } else {
        const shift = ((this.scrollOffset * 0.85) % chevronSpacing + chevronSpacing) % chevronSpacing;
        for (let col = 0; col < 5; col++) {
          const cx = 140 + col * 230;
          for (let y = -chevronSpacing + shift; y < CS.HEIGHT + chevronSpacing; y += chevronSpacing) {
            ctx.beginPath();
            if (isFlood) {
              ctx.moveTo(cx - 12, y - 8);
              ctx.lineTo(cx, y + 6);
              ctx.lineTo(cx + 12, y - 8);
            } else {
              ctx.moveTo(cx - 12, y + 8);
              ctx.lineTo(cx, y - 6);
              ctx.lineTo(cx + 12, y + 8);
            }
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    }
  }

  CS.TideSystem = TideSystem;
})();
