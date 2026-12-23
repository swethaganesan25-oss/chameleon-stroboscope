/* =========================================================
   CHAMELEON STROBOSCOPE — Chromatic Particle & FX System
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class ParticleSystem {
    constructor(maxParticles) {
      this.maxParticles = maxParticles || 240;
      this.particles = [];
      this.texts = [];
    }

    clear() {
      this.particles.length = 0;
      this.texts.length = 0;
    }

    emitBurst(x, y, color, count, speed) {
      const n = Math.min(count || 16, 48);
      const maxSpeed = speed || 150;
      for (let i = 0; i < n; i++) {
        if (this.particles.length >= this.maxParticles) {
          this.particles.shift();
        }
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
        const spd = maxSpeed * (0.35 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          r: 2.2 + Math.random() * 3.4,
          life: 0.4 + Math.random() * 0.35,
          maxLife: 0.75,
          color: color || "#00f5d4",
        });
      }
    }

    emitText(x, y, text, color) {
      this.texts.push({
        x,
        y,
        vy: -42,
        text,
        color: color || "#00f5d4",
        life: 1.05,
        maxLife: 1.05,
      });
      if (this.texts.length > 18) this.texts.shift();
    }

    update(dt) {
      const drag = Math.exp(-3.4 * dt);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= drag;
        p.vy *= drag;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.y += t.vy * dt;
        t.life -= dt;
        if (t.life <= 0) this.texts.splice(i, 1);
      }
    }

    render(ctx) {
      ctx.save();
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        const rad = p.r * (0.4 + 0.6 * alpha);
        ctx.fillStyle = p.color;
        // Outer halo circle replaces costly per-particle shadowBlur
        ctx.globalAlpha = alpha * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = "800 13px Consolas, monospace";
      ctx.textAlign = "center";
      for (const t of this.texts) {
        const alpha = Math.max(0, t.life / t.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#03120e";
        ctx.fillText(t.text, t.x + 1, t.y + 1);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.restore();
    }
  }

  CS.ParticleSystem = ParticleSystem;
})();
