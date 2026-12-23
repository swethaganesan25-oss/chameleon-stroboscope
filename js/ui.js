/* =========================================================
   CHAMELEON STROBOSCOPE — UI, Menus & HUD Controller
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  class UIController {
    constructor(game) {
      this.game = game;
      this.toastTimer = null;

      this.hudTop = document.getElementById("hud-top");
      this.hudBottom = document.getElementById("hud-bottom");
      this.hudLevel = document.getElementById("hud-level");
      this.hudLevelName = document.getElementById("hud-level-name");
      this.hudScore = document.getElementById("hud-score");
      this.hudTime = document.getElementById("hud-time");
      this.hudLives = document.getElementById("hud-lives");

      this.hudStrobeStatus = document.getElementById("hud-strobe-status");
      this.hudStrobeFill = document.getElementById("hud-strobe-fill");
      this.hudStrobeNeedle = document.getElementById("hud-strobe-needle");

      this.hudTideLabel = document.getElementById("hud-tide-label");
      this.hudTideFill = document.getElementById("hud-tide-fill");
      this.hudNodesStatus = document.getElementById("hud-nodes-status");

      this.toastBanner = document.getElementById("toast-banner");
      this.levelCardsContainer = document.getElementById("level-cards");
      this.muteBtn = document.getElementById("btn-mute");

      this.screens = {
        menu: document.getElementById("screen-menu"),
        levels: document.getElementById("screen-levels"),
        instructions: document.getElementById("screen-instructions"),
        pause: document.getElementById("screen-pause"),
        levelComplete: document.getElementById("screen-level-complete"),
        gameOver: document.getElementById("screen-game-over"),
        victory: document.getElementById("screen-victory"),
      };

      this.pigmentButtons = Array.from(document.querySelectorAll(".pigment-btn"));

      this._bindEvents();
      this.syncMuteButton();
      this.renderLevelCards();
      this.showHUD(false);
      this.showScreen("menu");
    }

    _on(id, handler) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", handler);
    }

    _bindEvents() {
      // Main menu buttons
      this._on("btn-play", () => {
        if (this.game.audio) this.game.audio.unlock();
        this.game.loadLevel(0, false);
      });
      this._on("btn-levels", () => {
        this.renderLevelCards();
        this.showScreen("levels");
      });
      this._on("btn-instructions", () => this.showScreen("instructions"));

      // Sub-screens back buttons
      this._on("btn-levels-back", () => this.showScreen("menu"));
      this._on("btn-instructions-back", () => this.showScreen("menu"));

      // HUD utility buttons
      this._on("btn-mute", () => {
        if (!this.game.audio) return;
        const muted = this.game.audio.toggleMute();
        this.game.saveData.muted = muted;
        this.game._persistSave();
        this.syncMuteButton();
      });
      this._on("btn-restart", () => this.game.restartLevel());
      this._on("btn-pause", () => this.game.togglePause());

      // Pigment buttons clickable via mouse/touch as well as 1/2/3 keys
      for (const btn of this.pigmentButtons) {
        btn.addEventListener("click", () => {
          const color = btn.getAttribute("data-pigment");
          this.game.onPigmentKey(color);
        });
      }

      // Pause menu
      this._on("btn-resume", () => this.game.togglePause());
      this._on("btn-pause-restart", () => this.game.restartLevel());
      this._on("btn-pause-levels", () => {
        this.showHUD(false);
        this.renderLevelCards();
        this.showScreen("levels");
        this.game.setState("levels");
      });
      this._on("btn-pause-menu", () => this.game.returnToMenu());

      // Level Completed screen
      this._on("btn-next-level", () => this.game.startNextLevel());
      this._on("btn-complete-replay", () => this.game.restartLevel());
      this._on("btn-complete-menu", () => this.game.returnToMenu());

      // Game Over screen
      this._on("btn-retry", () => this.game.restartLevel());
      this._on("btn-gameover-levels", () => {
        this.showHUD(false);
        this.renderLevelCards();
        this.showScreen("levels");
        this.game.setState("levels");
      });
      this._on("btn-gameover-menu", () => this.game.returnToMenu());

      // Final Victory screen
      this._on("btn-play-again", () => this.game.loadLevel(0, false));
      this._on("btn-victory-levels", () => {
        this.showHUD(false);
        this.renderLevelCards();
        this.showScreen("levels");
        this.game.setState("levels");
      });
      this._on("btn-victory-menu", () => this.game.returnToMenu());
    }

    syncMuteButton() {
      if (!this.muteBtn || !this.game.audio) return;
      this.muteBtn.textContent = this.game.audio.muted ? "🔇" : "🔊";
      this.muteBtn.title = this.game.audio.muted ? "Unmute Audio" : "Mute Audio";
    }

    showHUD(visible) {
      if (this.hudTop) this.hudTop.classList.toggle("hidden", !visible);
      if (this.hudBottom) this.hudBottom.classList.toggle("hidden", !visible);
    }

    hideAllScreens() {
      for (const key of Object.keys(this.screens)) {
        if (this.screens[key]) this.screens[key].classList.remove("active");
      }
    }

    showScreen(name) {
      this.hideAllScreens();
      if (this.screens[name]) {
        this.screens[name].classList.add("active");
      }
    }

    renderLevelCards() {
      if (!this.levelCardsContainer || !CS.LEVELS) return;
      this.levelCardsContainer.innerHTML = "";
      const unlocked = this.game.saveData.unlockedLevel || 1;

      CS.LEVELS.forEach((lvl, idx) => {
        const isUnlocked = lvl.id <= unlocked;
        const bestScore = this.game.saveData.bestScores[lvl.id] || 0;
        const bestTime = this.game.saveData.bestTimes[lvl.id];

        const card = document.createElement("div");
        card.className = "level-card" + (isUnlocked ? "" : " locked");

        card.innerHTML = `
          <div>
            <div class="level-card-num">LEVEL 0${lvl.id} • ${lvl.difficulty}</div>
            <h3>${lvl.name}</h3>
            <p>${lvl.subtitle}</p>
          </div>
          <div>
            <div class="level-meta">
              <span>BEST ${bestScore}</span>
              <span>${bestTime !== null ? CS.formatTime(bestTime) : "--:--"}</span>
            </div>
            <button type="button" class="btn ${isUnlocked ? "btn-primary" : "btn-ghost"}" ${isUnlocked ? "" : "disabled"}>
              ${isUnlocked ? `PLAY STAGE ${lvl.id}` : "LOCKED"}
            </button>
          </div>
        `;

        const btn = card.querySelector("button");
        if (isUnlocked && btn) {
          btn.addEventListener("click", () => {
            if (this.game.audio) this.game.audio.unlock();
            this.game.loadLevel(idx, false);
          });
        }

        this.levelCardsContainer.appendChild(card);
      });
    }

    updateLevelMeta(level, totalLevels) {
      if (this.hudLevel) this.hudLevel.textContent = `${level.id} / ${totalLevels}`;
      if (this.hudLevelName) this.hudLevelName.textContent = level.name;
    }

    updateScore(score) {
      if (this.hudScore) this.hudScore.textContent = String(Math.floor(score));
    }

    updateTime(seconds) {
      if (this.hudTime) this.hudTime.textContent = CS.formatTime(seconds);
    }

    updateLives(lives, maxLives) {
      if (!this.hudLives) return;
      let html = "";
      for (let i = 0; i < maxLives; i++) {
        html += `<span class="life-icon${i < lives ? "" : " lost"}">♥</span>`;
      }
      this.hudLives.innerHTML = html;
    }

    updatePigment(color) {
      for (const btn of this.pigmentButtons) {
        btn.classList.toggle("active", btn.getAttribute("data-pigment") === color);
      }
    }

    updateStrobeMeter(strobe) {
      if (!strobe) return;
      const pct = Math.round(strobe.getCooldownProgress() * 100);
      if (this.hudStrobeFill) this.hudStrobeFill.style.width = `${pct}%`;
      if (this.hudStrobeNeedle) {
        this.hudStrobeNeedle.style.left = `${(strobe.getFrequencyNeedle() * 100).toFixed(1)}%`;
      }
      if (this.hudStrobeStatus) {
        if (!strobe.isReady()) {
          this.hudStrobeStatus.textContent = "CHARGING";
        } else if (strobe.isInFrequencySync()) {
          this.hudStrobeStatus.textContent = "SYNC PEAK!";
        } else {
          this.hudStrobeStatus.textContent = "READY";
        }
      }
    }

    updateTideMeter(tide, activeNodes, totalNodes) {
      if (this.hudNodesStatus) {
        this.hudNodesStatus.textContent = `NODES ${activeNodes}/${totalNodes}`;
      }
      if (!tide) return;
      if (this.hudTideLabel) this.hudTideLabel.textContent = tide.getLabel();
      if (this.hudTideFill) {
        const pct = tide.enabled ? Math.round(tide.getProgress() * 100) : 100;
        this.hudTideFill.style.width = `${pct}%`;
        this.hudTideFill.classList.toggle("ebb", tide.direction < 0);
      }
    }

    showToast(message, tone) {
      if (!this.toastBanner) return;
      this.toastBanner.textContent = message;
      this.toastBanner.className = "toast-banner" + (tone ? ` ${tone}` : "");
      this.toastBanner.classList.remove("hidden");
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastBanner.classList.add("hidden");
      }, 1750);
    }

    showLevelComplete(info) {
      const titleEl = document.getElementById("complete-title");
      const scoreEl = document.getElementById("complete-score");
      const timeEl = document.getElementById("complete-time");
      const bonusEl = document.getElementById("complete-bonus");
      const bestEl = document.getElementById("complete-best");
      if (titleEl) titleEl.textContent = info.levelName || "STAGE CLEARED";
      if (scoreEl) scoreEl.textContent = String(info.stageScore);
      if (timeEl) timeEl.textContent = CS.formatTime(info.time);
      if (bonusEl) bonusEl.textContent = `+${info.timeBonus}`;
      if (bestEl) bestEl.textContent = String(info.best);
      this.showScreen("levelComplete");
    }

    showGameOver(info) {
      const reasonEl = document.getElementById("gameover-reason");
      const scoreEl = document.getElementById("gameover-score");
      const levelEl = document.getElementById("gameover-level");
      if (reasonEl) reasonEl.textContent = info.reason;
      if (scoreEl) scoreEl.textContent = String(info.score);
      if (levelEl) levelEl.textContent = `${info.level} / ${info.totalLevels}`;
      this.showScreen("gameOver");
    }

    showVictory(info) {
      const scoreEl = document.getElementById("victory-score");
      const timeEl = document.getElementById("victory-time");
      const bestEl = document.getElementById("victory-best");
      if (scoreEl) scoreEl.textContent = String(info.score);
      if (timeEl) timeEl.textContent = CS.formatTime(info.time);
      if (bestEl) bestEl.textContent = String(info.best);
      this.showScreen("victory");
    }
  }

  CS.UIController = UIController;
})();
