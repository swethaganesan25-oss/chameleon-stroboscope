/* =========================================================
   CHAMELEON STROBOSCOPE — Chromatic Vine Pathways & Islands
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class VinePathway {
    constructor(opts) {
      this.id = opts.id;
      this.x1 = opts.x1;
      this.y1 = opts.y1;
      this.x2 = opts.x2;
      this.y2 = opts.y2;
      this.width = opts.width || 44;
      this.pigment = opts.pigment || "neutral"; // neutral | red | green | blue
      this.requiresNodeId = opts.requiresNodeId || null;
      this.requiresAllNodes = Boolean(opts.requiresAllNodes);
      this.tidal = Boolean(opts.tidal);
      this.active = opts.pigment === "neutral" && !this.requiresNodeId && !this.requiresAllNodes;
      this.glowAmount = this.active ? 1 : 0;
    }

    update(dt, playerPigment, activeNodeIds, allNodesActive) {
      let shouldBeActive = false;

      if (this.requiresAllNodes) {
        shouldBeActive = Boolean(allNodesActive);
      } else if (this.requiresNodeId) {
        shouldBeActive = activeNodeIds.has(this.requiresNodeId);
        // Optional pigment shortcut for non-locked bridges only when specified
      } else if (this.pigment === "neutral") {
        shouldBeActive = true;
      } else {
        shouldBeActive = playerPigment === this.pigment;
      }

      this.active = shouldBeActive;
      const target = shouldBeActive ? 1 : 0;
      this.glowAmount += (target - this.glowAmount) * Math.min(1, dt * 8);
    }

    containsPlayer(player) {
      if (!this.active) return false;
      return player.isOnSegment(this.x1, this.y1, this.x2, this.y2, this.width * 0.52 + 4);
    }

    render(ctx, elapsed) {
      const p = CS.PIGMENTS[this.pigment] || CS.PIGMENTS.neutral;
      const dx = this.x2 - this.x1;
      const dy = this.y2 - this.y1;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const hw = this.width / 2;

      ctx.save();
      ctx.translate(this.x1, this.y1);
      ctx.rotate(angle);

      if (this.glowAmount > 0.2) {
        // Solid glowing chromatic vine bridge
        ctx.fillStyle = this.pigment === "neutral" ? "#0d3d2f" : p.dark;
        ctx.strokeStyle = p.hex;
        ctx.globalAlpha = 0.35 + this.glowAmount * 0.65;
        ctx.lineWidth = 2.8;
        ctx.shadowColor = p.hex;
        ctx.shadowBlur = 10 * this.glowAmount;
        ctx.beginPath();
        ctx.roundRect(-6, -hw, len + 12, this.width, 14);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Intertwining organic vine strands along the deck
        ctx.strokeStyle = p.bright;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.4 + this.glowAmount * 0.45;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          for (let sx = 0; sx <= len; sx += 16) {
            const wy = side * (hw - 7) + Math.sin(sx * 0.08 + elapsed * 2.4 + side) * 3.2;
            if (sx === 0) ctx.moveTo(sx, wy);
            else ctx.lineTo(sx, wy);
          }
          ctx.stroke();
        }

        // Flowing energy pulses along the vine path
        const pulsePos = (elapsed * 68) % (len + 40) - 20;
        if (pulsePos >= 0 && pulsePos <= len) {
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = 0.35 * this.glowAmount;
          ctx.beginPath();
          ctx.arc(pulsePos, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Translucent dashed outline showing required pigment / lock
        ctx.strokeStyle = p.hex;
        ctx.globalAlpha = 0.4 + 0.15 * Math.sin(elapsed * 4);
        ctx.lineWidth = 2.2;
        ctx.setLineDash([9, 9]);
        ctx.beginPath();
        ctx.roundRect(-4, -hw + 2, len + 8, this.width - 4, 12);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = p.soft;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(0, -hw + 4, len, this.width - 8);

        // Lock or color hint label centered on bridge
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = p.bright;
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        const tag = this.requiresAllNodes
          ? "SYNC ALL NODES"
          : this.requiresNodeId
          ? "NODE LOCKED"
          : `SHIFT ${p.name}`;
        ctx.fillText(tag, len / 2, 4);
      }

      // Subtle wet sheen cue for tide-affected bridges
      if (this.tidal && this.active) {
        ctx.strokeStyle = "rgba(0, 187, 249, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 10]);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(len - 10, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  CS.renderPlatform = function renderPlatform(ctx, plat, elapsed) {
    ctx.save();

    // Soft drop shadow into water below
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    if (plat.shape === "circle") {
      ctx.beginPath();
      ctx.arc(plat.x, plat.y + 8, plat.r + 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y + 8, plat.w, plat.h, 22);
      ctx.fill();
    }

    // Main mossy emerald stone body
    const rimColor = plat.accent || "#00f5d4";
    const gx = plat.shape === "circle" ? plat.x : plat.x + plat.w / 2;
    const gy = plat.shape === "circle" ? plat.y : plat.y + plat.h / 2;
    const gr = plat.shape === "circle" ? plat.r : Math.max(plat.w, plat.h) * 0.65;

    const grad = ctx.createRadialGradient(gx - gr * 0.18, gy - gr * 0.2, 8, gx, gy, gr);
    grad.addColorStop(0, "#155945");
    grad.addColorStop(0.65, "#0b3629");
    grad.addColorStop(1, "#061e17");

    ctx.fillStyle = grad;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = rimColor;
    ctx.shadowBlur = 10;

    if (plat.shape === "circle") {
      ctx.beginPath();
      ctx.arc(plat.x, plat.y, plat.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 22);
      ctx.fill();
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Subtle inner moss contour
    ctx.strokeStyle = "rgba(105, 240, 174, 0.18)";
    ctx.lineWidth = 1.5;
    if (plat.shape === "circle") {
      ctx.beginPath();
      ctx.arc(plat.x, plat.y, plat.r - 10, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(plat.x + 10, plat.y + 10, plat.w - 20, plat.h - 20, 15);
      ctx.stroke();
    }

    // Optional label on start / checkpoint islands
    if (plat.label) {
      ctx.font = "700 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(236, 253, 245, 0.65)";
      ctx.fillText(plat.label, gx, plat.shape === "circle" ? plat.y + plat.r - 14 : plat.y + plat.h - 12);
    }

    // Checkpoint beacon glow
    if (plat.isCheckpoint) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4);
      ctx.strokeStyle = plat.checkpointReached ? "#00e676" : "#00bbf9";
      ctx.globalAlpha = 0.45 + pulse * 0.35;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, 18 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  };

  CS.VinePathway = VinePathway;
})();
