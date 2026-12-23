/* =========================================================
   CHAMELEON STROBOSCOPE — Core Game Engine & Canvas Renderer
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  CS.WIDTH = 1200;
  CS.HEIGHT = 700;

  CS.PIGMENTS = {
    red: {
      name: "RED",
      hex: "#ff3366",
      bright: "#ff6b8f",
      dark: "#6a0f2c",
      glow: "rgba(255, 51, 102, 0.55)",
      soft: "rgba(255, 51, 102, 0.18)",
    },
    green: {
      name: "GREEN",
      hex: "#00e676",
      bright: "#69f0ae",
      dark: "#085432",
      glow: "rgba(0, 230, 118, 0.55)",
      soft: "rgba(0, 230, 118, 0.18)",
    },
    blue: {
      name: "BLUE",
      hex: "#00bbf9",
      bright: "#67e8f9",
      dark: "#094263",
      glow: "rgba(0, 187, 249, 0.55)",
      soft: "rgba(0, 187, 249, 0.18)",
    },
    neutral: {
      name: "PRISM",
      hex: "#00f5d4",
      bright: "#a7f3d0",
      dark: "#0b3b2f",
      glow: "rgba(0, 245, 212, 0.45)",
      soft: "rgba(0, 245, 212, 0.15)",
    },
  };

  CS.clamp = function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  };

  CS.lerp = function lerp(a, b, t) {
    return a + (b - a) * t;
  };

  CS.dist = function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  };

  CS.normalizeAngle = function normalizeAngle(angle) {
    let a = angle % (Math.PI * 2);
    if (a < -Math.PI) a += Math.PI * 2;
    if (a > Math.PI) a -= Math.PI * 2;
    return a;
  };

  CS.formatTime = function formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  };

  /**
   * Core game controller responsible for Canvas lifecycle,
   * responsive DPR scaling, and chromatic jungle rendering.
   */
  const STORAGE_KEY = "chameleon_stroboscope_save_v1";

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = 1;
      this.scale = 1;

      this.elapsed = 0;
      this.levelTime = 0;
      this.totalTime = 0;
      this.state = "menu";
      this.lastTimestamp = 0;
      this.rafId = null;
      this.running = false;

      this.currentLevelIndex = 0;
      this.currentLevel = null;
      this.platforms = [];
      this.vines = [];
      this.nodes = [];
      this.gears = [];
      this.predators = [];
      this.exit = null;

      this.score = 0;
      this.levelScore = 0;
      this.levelStartScore = 0;
      this.levelStartTime = 0;
      this.offGroundTimer = 0;
      this.tutorialWidthCache = {};
      this.lives = 3;
      this.maxLives = 3;
      this.syncCombo = 0;
      this.saveData = this._loadSave();

      this.screenShake = 0;
      this.ambientSpores = this._generateAmbientSpores(54);
      this.canopyVines = this._generateCanopyVines();
      this.backgroundCanvas = null;

      this.keys = new Set();
      this.player = CS.Player ? new CS.Player(120, CS.HEIGHT / 2) : null;
      this.strobe = CS.Stroboscope ? new CS.Stroboscope() : null;
      this.tide = CS.TideSystem ? new CS.TideSystem() : null;
      this.particles = CS.ParticleSystem ? new CS.ParticleSystem() : null;
      this.audio = CS.AudioManager ? new CS.AudioManager() : null;
      this.ui = null;

      this._bindInput();
      this.handleResize();
      window.addEventListener("resize", () => this.handleResize());
    }

    _loadSave() {
      const defaults = {
        unlockedLevel: 1,
        bestScores: { 1: 0, 2: 0, 3: 0 },
        bestTimes: { 1: null, 2: null, 3: null },
        highScore: 0,
        muted: false,
      };
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: CS.clamp(Number(parsed.unlockedLevel) || 1, 1, 3),
          bestScores: Object.assign({}, defaults.bestScores, parsed.bestScores),
          bestTimes: Object.assign({}, defaults.bestTimes, parsed.bestTimes),
          highScore: Number(parsed.highScore) || 0,
          muted: Boolean(parsed.muted),
        };
      } catch (_err) {
        return defaults;
      }
    }

    _persistSave() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
      } catch (_err) {
        // Ignore storage quota / privacy mode failures
      }
    }

    loadLevel(index, keepRunTotals) {
      const safeIdx = CS.clamp(index, 0, CS.LEVELS.length - 1);
      const data = CS.LEVELS[safeIdx];
      this.currentLevelIndex = safeIdx;
      this.currentLevel = data;

      this.platforms = data.platforms.map((p) => Object.assign({}, p, { checkpointReached: false }));
      this.vines = data.vines.map((v) => new CS.VinePathway(v));
      this.nodes = data.nodes.map((n) => new CS.StrobeNode(n));
      this.gears = data.gears.map((g) => new CS.Gear(g));
      this.predators = data.predators.map((pr) => new CS.PredatorEye(pr));
      this.exit = Object.assign({}, data.exit);

      this.levelTime = 0;
      this.levelScore = 0;
      this.syncCombo = 0;
      this.offGroundTimer = 0;
      if (!keepRunTotals) {
        this.score = 0;
        this.totalTime = 0;
      }
      this.levelStartScore = this.score;
      this.levelStartTime = this.totalTime;
      this.lives = this.maxLives;

      if (this.player) {
        this.player.reset(data.spawn.x, data.spawn.y, data.spawn.pigment || "red");
      }
      if (this.strobe) {
        this.strobe.reset();
        this.strobe.configure(data.strobe);
      }
      if (this.tide) {
        this.tide.configure(data.tide);
      }
      if (this.particles) {
        this.particles.clear();
      }

      this.keys.clear();
      this.setState("playing");
      if (this.ui) {
        this.ui.showHUD(true);
        this.ui.hideAllScreens();
        this.ui.updateLevelMeta(data, CS.LEVELS.length);
        this.ui.updatePigment(this.player ? this.player.pigment : "red");
        this.ui.updateLives(this.lives, this.maxLives);
        this.ui.updateScore(this.score);
      }
    }

    startNextLevel() {
      if (this.currentLevelIndex < CS.LEVELS.length - 1) {
        this.loadLevel(this.currentLevelIndex + 1, true);
      } else {
        this.setState("victory");
      }
    }

    restartLevel() {
      if (!this.currentLevel) return;
      // Restore pre-level run totals so retrying cannot inflate score or time
      this.score = this.levelStartScore;
      this.totalTime = this.levelStartTime;
      this.loadLevel(this.currentLevelIndex, this.currentLevelIndex > 0);
    }

    areAllNodesActive() {
      return this.nodes.length === 0 || this.nodes.every((n) => n.active);
    }

    isExitUnlocked() {
      if (!this.exit) return false;
      return !this.exit.requiresAllNodes || this.areAllNodesActive();
    }

    completeCurrentLevel() {
      const lvl = this.currentLevel;
      if (!lvl) return;

      const timeBonus = Math.max(0, Math.round((lvl.parTime - this.levelTime) * 12));
      const livesBonus = this.lives * 150;
      const stageBase = 300;
      const totalStageScore = this.levelScore + stageBase + timeBonus + livesBonus;

      this.score += stageBase + timeBonus + livesBonus;
      this.totalTime += this.levelTime;

      const prevBest = this.saveData.bestScores[lvl.id] || 0;
      if (totalStageScore > prevBest) {
        this.saveData.bestScores[lvl.id] = totalStageScore;
      }
      const prevTime = this.saveData.bestTimes[lvl.id];
      if (prevTime === null || this.levelTime < prevTime) {
        this.saveData.bestTimes[lvl.id] = Math.round(this.levelTime * 10) / 10;
      }
      if (this.score > this.saveData.highScore) {
        this.saveData.highScore = this.score;
      }
      if (lvl.id < 3 && this.saveData.unlockedLevel < lvl.id + 1) {
        this.saveData.unlockedLevel = lvl.id + 1;
      }
      this._persistSave();

      if (this.audio) this.audio.playLevelComplete();
      if (this.particles && this.exit) {
        this.particles.emitBurst(this.exit.x, this.exit.y, "#00f5d4", 36, 200);
        this.particles.emitBurst(this.exit.x, this.exit.y, "#f15bb5", 24, 160);
      }

      if (this.currentLevelIndex === CS.LEVELS.length - 1) {
        if (this.audio) this.audio.playVictory();
        this.setState("victory");
        if (this.ui) {
          this.ui.showVictory({
            score: this.score,
            time: this.totalTime,
            best: this.saveData.highScore,
          });
        }
      } else {
        this.setState("levelComplete");
        if (this.ui) {
          this.ui.showLevelComplete({
            levelName: lvl.name,
            stageScore: totalStageScore,
            time: this.levelTime,
            timeBonus,
            best: this.saveData.bestScores[lvl.id],
          });
        }
      }
    }

    renderExitPortal(ctx) {
      if (!this.exit) return;
      const unlocked = this.isExitUnlocked();
      const { x, y, radius } = this.exit;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.2);

      ctx.save();
      ctx.translate(x, y);

      // Outer portal vortex
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, radius + 16);
      if (unlocked) {
        glow.addColorStop(0, "rgba(255, 255, 255, 0.9)");
        glow.addColorStop(0.35, "rgba(0, 245, 212, 0.7)");
        glow.addColorStop(0.7, "rgba(241, 91, 181, 0.35)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        glow.addColorStop(0, "rgba(123, 44, 191, 0.45)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 16, 0, Math.PI * 2);
      ctx.fill();

      // Rotating concentric rings
      ctx.rotate(this.elapsed * (unlocked ? 1.8 : 0.4));
      ctx.strokeStyle = unlocked ? "#00f5d4" : "#9b5de5";
      ctx.lineWidth = unlocked ? 3.2 : 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-this.elapsed * (unlocked ? 3.1 : 0.7));
      ctx.strokeStyle = unlocked ? "#f15bb5" : "#ff3366";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();

      ctx.save();
      ctx.font = "800 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = unlocked ? "#ffffff" : "#f5d0fe";
      ctx.globalAlpha = 0.75 + pulse * 0.25;
      const activeCount = this.nodes.filter((n) => n.active).length;
      const label = unlocked ? "EXIT OPEN" : `SEALED ${activeCount}/${this.nodes.length}`;
      ctx.fillText(label, x, y + radius + 18);
      ctx.restore();
    }

    _bindInput() {
      this._onKeyDown = (e) => {
        const code = e.code;
        if (
          code === "ArrowUp" ||
          code === "ArrowDown" ||
          code === "ArrowLeft" ||
          code === "ArrowRight" ||
          code === "Space"
        ) {
          e.preventDefault();
        }

        const isRepeat = e.repeat;
        this.keys.add(code);

        if (isRepeat) return;

        if (code === "Digit1" || code === "Numpad1") {
          this.onPigmentKey("red");
        } else if (code === "Digit2" || code === "Numpad2") {
          this.onPigmentKey("green");
        } else if (code === "Digit3" || code === "Numpad3") {
          this.onPigmentKey("blue");
        } else if (code === "Space") {
          this.onFlashKey();
        } else if (code === "KeyP") {
          this.togglePause();
        } else if (code === "KeyR") {
          this.onRestartKey();
        } else if (code === "Escape") {
          this.onEscapeKey();
        }
      };

      this._onKeyUp = (e) => {
        this.keys.delete(e.code);
      };

      this._onBlur = () => {
        this.keys.clear();
      };

      window.addEventListener("keydown", this._onKeyDown, { passive: false });
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
    }

    getMovementVector() {
      let mx = 0;
      let my = 0;
      if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) mx -= 1;
      if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) mx += 1;
      if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) my -= 1;
      if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) my += 1;
      return { x: mx, y: my };
    }

    onPigmentKey(color) {
      if (this.state !== "playing" || !this.player) return;
      const changed = this.player.setPigment(color);
      if (changed) {
        if (this.audio) this.audio.playPigmentShift(color);
        if (this.particles) {
          this.particles.emitBurst(this.player.x, this.player.y, CS.PIGMENTS[color].hex, 14, 120);
        }
        if (this.ui) this.ui.updatePigment(color);
      }
    }
    onFlashKey() {
      if (this.state !== "playing" || !this.player || !this.strobe) return;
      const pulse = this.strobe.trigger(this.player.x, this.player.y, this.player.pigment);
      if (!pulse) {
        if (this.audio) this.audio.playMismatch();
        return;
      }

      this.player.flashPulse = 1.0;
      this.player.tongueTimer = 0.14;
      if (this.audio) this.audio.playStrobeFlash(this.player.pigment, pulse.freqBonus);
      if (this.particles) {
        this.particles.emitBurst(this.player.x, this.player.y, pulse.color, 18, 165);
      }

      // 1. Activate matching stroboscope nodes in range
      let nodesActivated = 0;
      for (const node of this.nodes) {
        if (this.strobe.evaluateNodeActivation(node, pulse)) {
          const isNew = node.activate();
          this.strobe.emitNodePulse(node.x, node.y, node.pigment, 160);
          if (isNew) {
            nodesActivated += 1;
            this.addScore(150, "NODE +150", node.x, node.y - 26, "#00f5d4");
            if (this.audio) this.audio.playNodeActivate();
            if (this.particles) {
              this.particles.emitBurst(node.x, node.y, CS.PIGMENTS[node.pigment].bright, 22, 170);
            }
          }
        }
      }

      // 2. Synchronize rotating gears in range
      let syncedCount = 0;
      let mismatchGear = null;
      let offTimingGear = null;

      for (const gear of this.gears) {
        const res = this.strobe.evaluateGearSync(gear, pulse);
        if (res.status === "perfect_sync") {
          const newlyFrozen = gear.freeze(res.freezeBonus);
          const chained = this._propagateGearSync(gear, res.freezeBonus);
          syncedCount += 1 + chained;
          this.syncCombo += 1;
          const pts = (newlyFrozen ? 120 : 40) * Math.min(4, this.syncCombo) + chained * 80;
          const label = pulse.freqBonus ? `PERFECT SYNC +${pts}` : `GEAR LOCK +${pts}`;
          this.addScore(pts, label, gear.x, gear.y - gear.radius - 16, "#00e676");
          if (this.audio) this.audio.playGearSync(true);
          if (this.particles) {
            this.particles.emitBurst(gear.x, gear.y, "#00f5d4", 20, 150);
          }
        } else if (res.status === "near_sync") {
          gear.freeze(res.freezeBonus);
          const chained = this._propagateGearSync(gear, res.freezeBonus);
          syncedCount += 1 + chained;
          const pts = 70 + chained * 50;
          this.addScore(pts, `SYNCED +${pts}`, gear.x, gear.y - gear.radius - 16, "#00bbf9");
          if (this.audio) this.audio.playGearSync(false);
        } else if (res.status === "off_timing") {
          gear.slowDown(1.5);
          offTimingGear = gear;
          this.syncCombo = 0;
        } else if (res.status === "wrong_pigment") {
          gear.triggerMismatch();
          mismatchGear = res;
        }
      }

      // 3. Dazzle nearby camouflage predators with the strobe flash
      let dazzled = 0;
      for (const pred of this.predators) {
        if (!pred.passive && CS.dist(pulse.x, pulse.y, pred.x, pred.y) <= pulse.maxR + 30) {
          pred.dazzle(3.2);
          dazzled += 1;
          this.addScore(60, "DAZZLED +60", pred.x, pred.y - 24, "#00f5d4");
        }
      }

      // Contextual HUD toast feedback
      if (this.ui) {
        if (syncedCount > 0) {
          this.ui.showToast(pulse.freqBonus ? "PERFECT STROBE SYNC!" : "GEARS FROZEN AT GAP!", "sync");
        } else if (nodesActivated > 0) {
          this.ui.showToast("NODE ACTIVATED — PATH UNLOCKED!", "sync");
        } else if (dazzled > 0) {
          this.ui.showToast("PREDATOR DAZZLED!", "sync");
        } else if (mismatchGear) {
          this.ui.showToast(`SHIFT TO ${mismatchGear.required.toUpperCase()} PIGMENT!`, "warn");
          if (this.audio) this.audio.playMismatch();
        } else if (offTimingGear) {
          this.ui.showToast("TIMING OFF — GEAR SLOWED", "warn");
          if (this.audio) this.audio.playMismatch();
        }
      }
    }

    onRestartKey() {
      if (this.state === "playing" || this.state === "paused" || this.state === "gameOver") {
        this.restartLevel();
      }
    }

    onEscapeKey() {
      if (this.state === "playing" || this.state === "paused" || this.state === "levelComplete" || this.state === "gameOver" || this.state === "victory") {
        this.returnToMenu();
      }
    }

    returnToMenu() {
      this.setState("menu");
      this.keys.clear();
      if (this.ui) {
        this.ui.showHUD(false);
        this.ui.showScreen("menu");
      }
    }

    addScore(points, label, x, y, color) {
      this.levelScore += points;
      this.score += points;
      if (this.particles && label) {
        this.particles.emitText(x, y, label, color || "#00f5d4");
      }
      if (this.ui) this.ui.updateScore(this.score);
    }

    loseLife(reason) {
      if (!this.player || this.player.invulnTimer > 0) return;

      this.lives -= 1;
      this.syncCombo = 0;
      this.screenShake = 1.0;

      if (this.audio) this.audio.playHit();
      if (this.particles) {
        this.particles.emitBurst(this.player.x, this.player.y, "#ff3366", 28, 210);
      }
      if (this.ui) {
        this.ui.updateLives(this.lives, this.maxLives);
        if (reason) this.ui.showToast(reason, "warn");
      }

      if (this.lives <= 0) {
        if (this.audio) this.audio.playGameOver();
        this.setState("gameOver");
        if (this.ui) {
          this.ui.showGameOver({
            score: this.score,
            level: this.currentLevelIndex + 1,
            totalLevels: CS.LEVELS.length,
            reason: reason || "The chromatic jungle overwhelmed your stroboscope sync.",
          });
        }
        return;
      }

      this.player.respawnAtCheckpoint();
      for (const pred of this.predators) {
        pred.awareness = 0;
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        if (!this.running) return;
        const rawDt = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;
        const dt = CS.clamp(rawDt, 0, 0.05);

        this.update(dt);
        this.render(dt);

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setState(newState) {
      this.state = newState;
    }

    togglePause() {
      if (this.state === "playing") {
        this.setState("paused");
        this.keys.clear();
        if (this.ui) this.ui.showScreen("pause");
      } else if (this.state === "paused") {
        this.setState("playing");
        this.lastTimestamp = performance.now();
        if (this.ui) this.ui.hideAllScreens();
      }
    }

    update(dt) {
      this.elapsed += dt;
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 2.8);
      }

      // Advance ambient spores even on menu for living jungle backdrop
      for (const s of this.ambientSpores) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y < -12) {
          s.y = CS.HEIGHT + 12;
          s.x = Math.random() * CS.WIDTH;
        }
        if (s.x < -12) s.x = CS.WIDTH + 12;
        if (s.x > CS.WIDTH + 12) s.x = -12;
      }

      if (this.state === "playing") {
        this.levelTime += dt;

        // 1. Tide current cycle & ebb/flood reversal
        if (this.tide) {
          const reversed = this.tide.update(dt);
          for (const g of this.gears) {
            g.setTideDirection(this.tide.direction);
          }
          if (reversed) {
            if (this.audio) this.audio.playTideShift();
            if (this.ui) this.ui.showToast(`TIDE REVERSED: ${this.tide.getLabel()}`, "info");
          }
        }

        // 2. Stroboscope controller
        if (this.strobe) this.strobe.update(dt);

        // 3. Nodes & vine network activation
        const activeNodeIds = new Set();
        for (const node of this.nodes) {
          node.update(dt);
          if (node.active) activeNodeIds.add(node.id);
        }
        const allNodesActive = this.areAllNodesActive();
        for (const vine of this.vines) {
          vine.update(dt, this.player ? this.player.pigment : "red", activeNodeIds, allNodesActive);
        }

        // 4. Rotating gears
        for (const gear of this.gears) {
          gear.update(dt);
        }

        // 5. Player movement with optional tide drift on wet bridges
        if (this.player) {
          let driftX = 0;
          let driftY = 0;
          if (this.tide && this.tide.enabled) {
            const onTidalVine = this.vines.some((v) => v.tidal && v.containsPlayer(this.player));
            if (onTidalVine) {
              const dv = this.tide.getDriftVector();
              driftX = dv.x;
              driftY = dv.y;
            }
          }

          const mv = this.getMovementVector();
          this.player.update(dt, mv.x, mv.y, driftX, driftY);

          // Check solid surface support & gear hazards
          let onPlatform = false;
          for (const plat of this.platforms) {
            if (this.player.isOnPlatform(plat)) {
              onPlatform = true;
              if (plat.isCheckpoint && !plat.checkpointReached) {
                plat.checkpointReached = true;
                const cx = plat.shape === "circle" ? plat.x : plat.x + plat.w / 2;
                const cy = plat.shape === "circle" ? plat.y : plat.y + plat.h / 2;
                this.player.setSpawn(cx, cy);
                this.addScore(100, "CHECKPOINT", cx, cy - 30, "#00f5d4");
                if (this.audio) this.audio.playNodeActivate();
                if (this.ui) this.ui.showToast("CHECKPOINT SAVED", "sync");
              }
            }
          }

          let onVine = false;
          for (const vine of this.vines) {
            if (vine.containsPlayer(this.player)) {
              onVine = true;
              break;
            }
          }

          let onSafeGear = false;
          let hitGearHazard = false;
          for (const gear of this.gears) {
            const res = gear.evaluatePlayer(this.player);
            if (res === "safe_deck") {
              onSafeGear = true;
            } else if (res === "hazard_tooth" || res === "hazard_moving") {
              hitGearHazard = true;
              break;
            }
          }

          if (hitGearHazard) {
            this.offGroundTimer = 0;
            this.loseLife("STRUCK BY SPINNING GEAR!");
          } else if (!onPlatform && !onVine && !onSafeGear) {
            // Brief coyote grace prevents unfair instant falls when grazing corners
            this.offGroundTimer += dt;
            if (this.offGroundTimer >= 0.14) {
              this.offGroundTimer = 0;
              this.loseLife("FELL INTO CHROMATIC STREAM!");
            }
          } else {
            this.offGroundTimer = 0;
          }

          // Check Exit Portal victory condition
          if (this.exit && this.isExitUnlocked()) {
            if (CS.dist(this.player.x, this.player.y, this.exit.x, this.exit.y) <= this.exit.radius + 14) {
              this.completeCurrentLevel();
            }
          }
        }

        // 6. Predator eyes & awareness detection
        for (const pred of this.predators) {
          pred.update(dt, this.elapsed);
          if (this.player) {
            const struck = pred.evaluateDetection(this.player, dt);
            if (struck) {
              this.loseLife("DETECTED BY CAMOUFLAGE PREDATOR!");
            }
          }
        }

        // 7. Particles & live HUD update
        if (this.particles) this.particles.update(dt);
        if (this.ui) {
          this.ui.updateTime(this.levelTime);
          this.ui.updateStrobeMeter(this.strobe);
          this.ui.updateTideMeter(this.tide, activeNodeIds.size, this.nodes.length);
        }
      } else if (this.tide) {
        // Gentle ambient stream motion on menu
        this.tide.scrollOffset += dt * 24;
      }
    }

    _generateAmbientSpores(count) {
      const colors = ["#00f5d4", "#00bbf9", "#f15bb5", "#7b2cbf", "#00e676", "#ff3366"];
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * CS.WIDTH,
          y: Math.random() * CS.HEIGHT,
          r: 1.4 + Math.random() * 2.8,
          vx: (Math.random() - 0.5) * 18,
          vy: -8 - Math.random() * 16,
          phase: Math.random() * Math.PI * 2,
          color: colors[i % colors.length],
        });
      }
      return list;
    }

    _generateCanopyVines() {
      const vines = [];
      for (let i = 0; i < 14; i++) {
        vines.push({
          x: (i / 13) * CS.WIDTH + (Math.random() - 0.5) * 40,
          len: 70 + Math.random() * 120,
          sway: Math.random() * Math.PI * 2,
          amp: 6 + Math.random() * 10,
          color: i % 3 === 0 ? "#00f5d4" : i % 3 === 1 ? "#f15bb5" : "#00bbf9",
        });
      }
      return vines;
    }

    handleResize() {
      const parent = this.canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : { width: CS.WIDTH, height: CS.HEIGHT };
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetAspect = CS.WIDTH / CS.HEIGHT;
      let displayW = rect.width;
      let displayH = rect.height;

      if (displayW / displayH > targetAspect) {
        displayW = displayH * targetAspect;
      } else {
        displayH = displayW / targetAspect;
      }

      this.canvas.style.width = Math.max(240, Math.floor(displayW)) + "px";
      this.canvas.style.height = Math.max(140, Math.floor(displayH)) + "px";
      this.canvas.width = Math.round(CS.WIDTH * this.dpr);
      this.canvas.height = Math.round(CS.HEIGHT * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.scale = displayW / CS.WIDTH;
      // Redraw immediately so resizing while paused/idle never clears the frame
      if (this.backgroundCanvas) {
        this.render();
      }
    }

    _buildStaticBackground() {
      const off = document.createElement("canvas");
      off.width = CS.WIDTH;
      off.height = CS.HEIGHT;
      const octx = off.getContext("2d");

      // Deep emerald jungle base gradient
      const bg = octx.createRadialGradient(
        CS.WIDTH * 0.5, CS.HEIGHT * 0.48, 80,
        CS.WIDTH * 0.5, CS.HEIGHT * 0.5, CS.WIDTH * 0.72
      );
      bg.addColorStop(0, "#0b3628");
      bg.addColorStop(0.5, "#062119");
      bg.addColorStop(1, "#020e0a");
      octx.fillStyle = bg;
      octx.fillRect(0, 0, CS.WIDTH, CS.HEIGHT);

      // Subtle atmospheric chromatic nebula pockets
      const pockets = [
        { x: 180, y: 120, r: 260, c: "rgba(123, 44, 191, 0.16)" },
        { x: 1020, y: 140, r: 280, c: "rgba(0, 187, 249, 0.12)" },
        { x: 600, y: 580, r: 340, c: "rgba(241, 91, 181, 0.10)" },
        { x: 240, y: 560, r: 240, c: "rgba(0, 230, 118, 0.10)" },
        { x: 960, y: 540, r: 250, c: "rgba(255, 51, 102, 0.08)" },
      ];
      for (const p of pockets) {
        const g = octx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.r);
        g.addColorStop(0, p.c);
        g.addColorStop(1, "rgba(0,0,0,0)");
        octx.fillStyle = g;
        octx.fillRect(0, 0, CS.WIDTH, CS.HEIGHT);
      }

      // Faint hexagonal bioluminescent floor grid
      octx.save();
      octx.strokeStyle = "rgba(0, 245, 212, 0.045)";
      octx.lineWidth = 1;
      for (let x = 0; x <= CS.WIDTH; x += 60) {
        octx.beginPath();
        octx.moveTo(x, 0);
        octx.lineTo(x, CS.HEIGHT);
        octx.stroke();
      }
      for (let y = 0; y <= CS.HEIGHT; y += 60) {
        octx.beginPath();
        octx.moveTo(0, y);
        octx.lineTo(CS.WIDTH, y);
        octx.stroke();
      }
      octx.restore();

      // Perimeter jungle fern silhouettes
      octx.fillStyle = "rgba(2, 16, 12, 0.85)";
      for (let i = 0; i < 20; i++) {
        const x = (i / 19) * CS.WIDTH;
        const r = 42 + (i % 3) * 16;
        octx.beginPath();
        octx.arc(x, -8, r, 0, Math.PI * 2);
        octx.fill();
        octx.beginPath();
        octx.arc(x, CS.HEIGHT + 12, r * 0.9, 0, Math.PI * 2);
        octx.fill();
      }
      for (let i = 0; i < 12; i++) {
        const y = (i / 11) * CS.HEIGHT;
        const r = 36 + (i % 2) * 18;
        octx.beginPath();
        octx.arc(-10, y, r, 0, Math.PI * 2);
        octx.fill();
        octx.beginPath();
        octx.arc(CS.WIDTH + 10, y, r, 0, Math.PI * 2);
        octx.fill();
      }

      // Vignette
      const vig = octx.createRadialGradient(
        CS.WIDTH / 2, CS.HEIGHT / 2, CS.HEIGHT * 0.34,
        CS.WIDTH / 2, CS.HEIGHT / 2, CS.WIDTH * 0.68
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(1, 8, 6, 0.58)");
      octx.fillStyle = vig;
      octx.fillRect(0, 0, CS.WIDTH, CS.HEIGHT);

      this.backgroundCanvas = off;
    }

    renderBackground(ctx) {
      if (!this.backgroundCanvas) this._buildStaticBackground();
      ctx.drawImage(this.backgroundCanvas, 0, 0);

      // Gentle swaying top canopy glow vines
      ctx.save();
      for (const v of this.canopyVines) {
        const swayX = Math.sin(this.elapsed * 1.1 + v.sway) * v.amp;
        ctx.strokeStyle = v.color;
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(v.x, 0);
        ctx.quadraticCurveTo(v.x + swayX * 0.6, v.len * 0.55, v.x + swayX, v.len);
        ctx.stroke();

        ctx.fillStyle = v.color;
        ctx.globalAlpha = 0.45 + 0.2 * Math.sin(this.elapsed * 2.5 + v.sway);
        ctx.beginPath();
        ctx.arc(v.x + swayX, v.len, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    renderAmbientSpores(ctx) {
      ctx.save();
      for (const s of this.ambientSpores) {
        const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(this.elapsed * 2.2 + s.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _getActiveTutorialStep() {
      if (!this.currentLevel || !this.currentLevel.tutorialSteps || !this.currentLevel.tutorialSteps.length) {
        return null;
      }
      for (const step of this.currentLevel.tutorialSteps) {
        if (step.condition === "moveRight" && this.player.x < step.minX) return step;
        if (step.condition === "pigment" && this.player.pigment !== step.pigment && this.player.x < 460) {
          const n = this.nodes.find((nd) => nd.id === "n1");
          if (!n || !n.active) return step;
        }
        if (step.condition === "nodeActive") {
          const n = this.nodes.find((nd) => nd.id === step.nodeId);
          if (n && !n.active) return step;
        }
        if (step.condition === "gearFrozenOrPassed") {
          const g = this.gears.find((gr) => gr.id === step.gearId);
          if (this.player.x < step.passX && g && !g.frozen) return step;
        }
        if (step.condition === "pigmentOrPassed") {
          if (this.player.x < step.passX && this.player.pigment !== step.pigment) return step;
        }
        if (step.condition === "always") return step;
      }
      return null;
    }

    _propagateGearSync(sourceGear, freezeMult) {
      if (!sourceGear || !sourceGear.linkedGearIds || !sourceGear.linkedGearIds.length) return 0;
      let chained = 0;
      for (const linkedId of sourceGear.linkedGearIds) {
        const target = this.gears.find((g) => g.id === linkedId);
        if (target && !target.frozen) {
          target.freeze(freezeMult * 0.9);
          chained += 1;
          if (this.strobe) {
            this.strobe.emitNodePulse(target.x, target.y, target.pigment, target.radius + 70);
          }
          if (this.particles) {
            this.particles.emitBurst(target.x, target.y, "#00f5d4", 12, 110);
          }
        }
      }
      return chained;
    }

    renderConduits(ctx) {
      ctx.save();
      const dashOffset = -(this.elapsed * 42);

      // Node -> Gear and Node -> Vine conduits
      for (const node of this.nodes) {
        const p = CS.PIGMENTS[node.pigment] || CS.PIGMENTS.neutral;

        for (const gid of node.linkedGearIds || []) {
          const g = this.gears.find((gr) => gr.id === gid);
          if (!g) continue;
          ctx.strokeStyle = node.active ? p.bright : p.hex;
          ctx.globalAlpha = node.active ? 0.52 : 0.16;
          ctx.lineWidth = node.active ? 2.6 : 1.6;
          ctx.setLineDash([7, 7]);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(g.x, g.y);
          ctx.stroke();
        }

        for (const vid of node.linkedVineIds || []) {
          const v = this.vines.find((vn) => vn.id === vid);
          if (!v) continue;
          ctx.strokeStyle = node.active ? p.bright : p.hex;
          ctx.globalAlpha = node.active ? 0.45 : 0.16;
          ctx.lineWidth = node.active ? 2.2 : 1.4;
          ctx.setLineDash([5, 7]);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo((v.x1 + v.x2) / 2, (v.y1 + v.y2) / 2);
          ctx.stroke();
        }
      }

      // Interconnected Gear <-> Gear sync beams
      const drawn = new Set();
      for (const g of this.gears) {
        for (const lid of g.linkedGearIds || []) {
          const pairKey = [g.id, lid].sort().join(":");
          if (drawn.has(pairKey)) continue;
          drawn.add(pairKey);
          const other = this.gears.find((gr) => gr.id === lid);
          if (!other) continue;
          const bothFrozen = g.frozen && other.frozen;
          ctx.strokeStyle = bothFrozen ? "#00f5d4" : "#f15bb5";
          ctx.globalAlpha = bothFrozen ? 0.85 : 0.34;
          ctx.lineWidth = bothFrozen ? 3.5 : 2.2;
          ctx.setLineDash([10, 6]);
          ctx.lineDashOffset = dashOffset * 1.4;
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(other.x, other.y);
          ctx.stroke();
        }
      }

      ctx.setLineDash([]);
      ctx.restore();
    }

    renderTutorialPrompt(ctx) {
      const step = this._getActiveTutorialStep();
      if (!step) return;

      // Floating directional marker above target
      if (step.target) {
        const bob = Math.sin(this.elapsed * 5.2) * 7;
        const tx = step.target.x;
        const ty = step.target.y - 68 + bob;
        ctx.save();
        ctx.fillStyle = step.color || "#00f5d4";
        ctx.shadowColor = step.color || "#00f5d4";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(tx, ty + 14);
        ctx.lineTo(tx - 10, ty - 2);
        ctx.lineTo(tx + 10, ty - 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Top-center diegetic tutorial pill (width cached per step for smooth 60fps)
      ctx.save();
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      const label = step.text;
      if (!this.tutorialWidthCache[step.id]) {
        this.tutorialWidthCache[step.id] = ctx.measureText(label).width;
      }
      const pillW = Math.min(CS.WIDTH - 80, this.tutorialWidthCache[step.id] + 114);
      const pillX = (CS.WIDTH - pillW) / 2;
      const pillY = 26;

      ctx.fillStyle = "rgba(4, 21, 16, 0.88)";
      ctx.strokeStyle = step.color || "#00f5d4";
      ctx.lineWidth = 2;
      ctx.shadowColor = step.color || "#00f5d4";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, 38, 19);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Key badge on left
      ctx.fillStyle = step.color || "#00f5d4";
      ctx.beginPath();
      ctx.roundRect(pillX + 10, pillY + 7, 74, 24, 12);
      ctx.fill();

      ctx.fillStyle = "#03120e";
      ctx.font = "800 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(step.keyHint || "TIP", pillX + 47, pillY + 19);

      ctx.fillStyle = "#ecfdf5";
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(label, pillX + 96, pillY + 19);
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      ctx.save();
      if (this.screenShake > 0) {
        const mag = this.screenShake * 8;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      this.renderBackground(ctx);
      if (this.tide) this.tide.render(ctx, this.elapsed);

      if (this.currentLevel && this.state !== "menu") {
        this.renderConduits(ctx);
        for (const vine of this.vines) vine.render(ctx, this.elapsed);
        for (const plat of this.platforms) CS.renderPlatform(ctx, plat, this.elapsed);
        this.renderExitPortal(ctx);
        for (const gear of this.gears) gear.render(ctx, this.elapsed);
        for (const node of this.nodes) node.render(ctx, this.elapsed);
        if (this.player) this.player.render(ctx, this.elapsed);
        for (const pred of this.predators) pred.render(ctx, this.elapsed);
        if (this.strobe) this.strobe.render(ctx);
        if (this.particles) this.particles.render(ctx);
        if (this.state === "playing") this.renderTutorialPrompt(ctx);
      }

      this.renderAmbientSpores(ctx);
      ctx.restore();
    }
  }

  CS.Game = Game;
})();
