/* =========================================================
   CHAMELEON STROBOSCOPE — Player Chameleon Entity
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.spawnX = x;
      this.spawnY = y;
      this.radius = 16;

      this.vx = 0;
      this.vy = 0;
      this.maxSpeed = 235;
      this.accel = 1650;
      this.friction = 10;

      this.angle = 0;
      this.walkCycle = 0;
      this.pigment = "red";
      this.invulnTimer = 0;
      this.flashPulse = 0;
      this.shiftPulse = 0;
      this.tongueTimer = 0;
      this.trail = [];
    }

    reset(x, y, pigment) {
      this.x = x;
      this.y = y;
      this.spawnX = x;
      this.spawnY = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.invulnTimer = 0.8;
      this.flashPulse = 0;
      this.shiftPulse = 0;
      this.tongueTimer = 0;
      this.trail.length = 0;
      if (pigment) {
        this.pigment = pigment;
      }
    }

    setSpawn(x, y) {
      this.spawnX = x;
      this.spawnY = y;
    }

    respawnAtCheckpoint() {
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.invulnTimer = 1.6;
      this.trail.length = 0;
    }

    update(dt, moveX, moveY, externalVx, externalVy) {
      // Normalize diagonal input
      let ix = moveX;
      let iy = moveY;
      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }

      if (mag > 0.01) {
        this.vx += ix * this.accel * dt;
        this.vy += iy * this.accel * dt;
        const speed = Math.hypot(this.vx, this.vy);
        if (speed > this.maxSpeed) {
          this.vx = (this.vx / speed) * this.maxSpeed;
          this.vy = (this.vy / speed) * this.maxSpeed;
        }
        const targetAngle = Math.atan2(iy, ix);
        const diff = CS.normalizeAngle(targetAngle - this.angle);
        this.angle += diff * Math.min(1, dt * 14);
        this.walkCycle += dt * (9 + (speed / this.maxSpeed) * 6);
      } else {
        const damp = Math.exp(-this.friction * dt);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.abs(this.vx) < 2) this.vx = 0;
        if (Math.abs(this.vy) < 2) this.vy = 0;
      }

      const evx = externalVx || 0;
      const evy = externalVy || 0;

      this.x += (this.vx + evx) * dt;
      this.y += (this.vy + evy) * dt;

      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.flashPulse > 0) this.flashPulse = Math.max(0, this.flashPulse - dt * 2.6);
      if (this.shiftPulse > 0) this.shiftPulse = Math.max(0, this.shiftPulse - dt * 3.0);
      if (this.tongueTimer > 0) this.tongueTimer = Math.max(0, this.tongueTimer - dt);

      // Motion shimmer trail
      const moving = Math.hypot(this.vx, this.vy) > 40;
      if (moving) {
        this.trail.push({ x: this.x, y: this.y, life: 0.28, color: CS.PIGMENTS[this.pigment].hex });
        if (this.trail.length > 14) this.trail.shift();
      }
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }
    }

    render(ctx, elapsed) {
      const pColor = CS.PIGMENTS[this.pigment] || CS.PIGMENTS.red;

      // Chromatic trail dots
      for (const t of this.trail) {
        const alpha = (t.life / 0.28) * 0.35;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, this.radius * 0.55 * (t.life / 0.28), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Invulnerability blink
      if (this.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      ctx.translate(this.x, this.y);

      // Pigment ground aura ring
      const auraR = this.radius + 9 + Math.sin(elapsed * 5) * 2 + this.shiftPulse * 12 + this.flashPulse * 16;
      const aura = ctx.createRadialGradient(0, 0, this.radius * 0.3, 0, 0, auraR);
      aura.addColorStop(0, pColor.soft);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pColor.hex;
      ctx.globalAlpha *= 0.65;
      ctx.lineWidth = 1.6 + this.shiftPulse * 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5 + this.shiftPulse * 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = this.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0 ? 0.5 : 1;
      ctx.rotate(this.angle);

      // Animated curling spiral tail
      const tailWag = Math.sin(this.walkCycle) * 4 + Math.sin(elapsed * 3) * 1.5;
      ctx.strokeStyle = pColor.hex;
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.bezierCurveTo(-20, tailWag, -27, -10 + tailWag * 0.5, -23, -14 + tailWag * 0.4);
      ctx.bezierCurveTo(-19, -18 + tailWag * 0.3, -14, -12 + tailWag * 0.3, -18, -10 + tailWag * 0.3);
      ctx.stroke();

      // Stepping little feet
      const step = Math.sin(this.walkCycle) * 4;
      ctx.strokeStyle = pColor.bright;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      // Front feet
      ctx.moveTo(4, -8); ctx.lineTo(8 + step, -14);
      ctx.moveTo(4, 8); ctx.lineTo(8 - step, 14);
      // Back feet
      ctx.moveTo(-6, -8); ctx.lineTo(-9 - step, -13);
      ctx.moveTo(-6, 8); ctx.lineTo(-9 + step, 13);
      ctx.stroke();

      // Chameleon torso
      ctx.fillStyle = pColor.hex;
      ctx.shadowColor = pColor.hex;
      ctx.shadowBlur = 12 + this.flashPulse * 18;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Dorsal stripes
      ctx.strokeStyle = "rgba(3, 18, 14, 0.45)";
      ctx.lineWidth = 2.4;
      for (const sx of [-7, -2, 3]) {
        ctx.beginPath();
        ctx.moveTo(sx, -6);
        ctx.lineTo(sx, 6);
        ctx.stroke();
      }

      // Head & casque crest
      ctx.fillStyle = pColor.bright;
      ctx.beginPath();
      ctx.ellipse(12, 0, 9.5, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Optional tongue flick during flash/shift
      if (this.tongueTimer > 0) {
        ctx.strokeStyle = "#f15bb5";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(19 + Math.sin((this.tongueTimer / 0.16) * Math.PI) * 18, 0);
        ctx.stroke();
      }

      // Swiveling turret eyes
      const eyeLook = Math.sin(elapsed * 2.5) * 1.1;
      for (const ey of [-5.2, 5.2]) {
        ctx.fillStyle = "#041510";
        ctx.beginPath();
        ctx.arc(13, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(14.1, ey + eyeLook * 0.4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flash crown highlight
      if (this.flashPulse > 0.05) {
        ctx.fillStyle = `rgba(255, 255, 255, ${this.flashPulse * 0.7})`;
        ctx.beginPath();
        ctx.ellipse(2, 0, 17, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  CS.Player = Player;
})();
