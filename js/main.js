/* =========================================================
   CHAMELEON STROBOSCOPE — Application Entry Bootstrap
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  function bootstrap() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Chameleon Stroboscope: #game-canvas element not found.");
    }

    const game = new CS.Game(canvas);

    // Restore persisted audio mute preference
    if (game.audio && game.saveData) {
      game.audio.setMuted(Boolean(game.saveData.muted));
    }

    // Wire UI controller & HUD
    const ui = new CS.UIController(game);
    game.ui = ui;

    // Expose handle cleanly for optional debugging without polluting globals
    CS.instance = game;

    // Launch delta-time animation loop (animated jungle menu backdrop)
    game.start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
