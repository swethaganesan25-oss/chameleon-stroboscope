/* =========================================================
   CHAMELEON STROBOSCOPE — Three Handcrafted Levels
   EXACTLY THREE PLAYABLE LEVELS (NO FOURTH/BONUS LEVEL)
   ========================================================= */

(function () {
  "use strict";

  const CS = (window.CS = window.CS || {});

  CS.LEVELS = [
    /* -------------------------------------------------------
       LEVEL 1 – CHROMATIC AWAKENING
       Guided starter stage with calm emerald jungle, one
       stroboscope network, two wide-gap rotating gears, and
       non-aggressive atmospheric predator eyes.
       ------------------------------------------------------- */
    {
      id: 1,
      name: "CHROMATIC AWAKENING",
      subtitle: "Learn RGB pigment shifting, stroboscope flash sync, and safe gear boarding.",
      difficulty: "STARTER",
      spawn: { x: 108, y: 350, pigment: "red" },
      exit: { x: 1088, y: 350, radius: 34, requiresAllNodes: false },
      parTime: 45,
      strobe: {
        cooldownDuration: 0.9,
        flashRadius: 310,
        freqSpeed: 0.65,
      },
      tide: {
        enabled: false,
        interval: 16,
        strength: 0,
        axis: "vertical",
        initialState: "flood",
      },
      platforms: [
        { id: "p_start", shape: "rect", x: 36, y: 272, w: 158, h: 156, accent: "#00f5d4", label: "START" },
        { id: "p_node", shape: "rect", x: 266, y: 264, w: 156, h: 172, accent: "#00e676", label: "NODE BAY" },
        { id: "p_mid", shape: "rect", x: 636, y: 270, w: 158, h: 160, accent: "#00bbf9", isCheckpoint: true, label: "CHECKPOINT" },
        { id: "p_exit", shape: "rect", x: 1012, y: 272, w: 150, h: 156, accent: "#f15bb5", label: "EXIT PORTAL" },
      ],
      vines: [
        { id: "v1", x1: 186, y1: 350, x2: 278, y2: 350, width: 56, pigment: "neutral" },
        { id: "v2", x1: 410, y1: 350, x2: 498, y2: 350, width: 54, pigment: "green", requiresNodeId: "n1" },
        { id: "v3", x1: 938, y1: 350, x2: 1024, y2: 350, width: 54, pigment: "blue" },
      ],
      nodes: [
        {
          id: "n1",
          x: 344,
          y: 306,
          radius: 21,
          pigment: "green",
          linkedVineIds: ["v2"],
          linkedGearIds: ["g1"],
          permanent: true,
          label: "SHIFT 2 + SPACE",
        },
      ],
      gears: [
        {
          id: "g1",
          x: 565,
          y: 350,
          radius: 78,
          teeth: 16,
          pigment: "green",
          targetAngle: 0,
          initialAngle: 0.7,
          speed: 0.56,
          direction: 1,
          safeArc: 0.64,
          bridgeHalfWidth: 28,
          freezeDuration: 7.2,
          affectedByTide: false,
        },
        {
          id: "g2",
          x: 868,
          y: 350,
          radius: 78,
          teeth: 16,
          pigment: "blue",
          targetAngle: 0,
          initialAngle: 1.9,
          speed: 0.72,
          direction: -1,
          safeArc: 0.58,
          bridgeHalfWidth: 27,
          freezeDuration: 6.8,
          affectedByTide: false,
        },
      ],
      predators: [
        {
          id: "pr1_a",
          x: 565,
          y: 112,
          pigment: "red",
          passive: true,
          baseAngle: Math.PI / 2,
          sweepAmp: 0.4,
        },
        {
          id: "pr1_b",
          x: 868,
          y: 590,
          pigment: "blue",
          passive: true,
          baseAngle: -Math.PI / 2,
          sweepAmp: 0.45,
        },
      ],
      tutorialSteps: [
        {
          id: "move",
          condition: "moveRight",
          minX: 250,
          text: "USE WASD OR ARROW KEYS TO CROSS THE VINE BRIDGE",
          keyHint: "WASD / ↑↓←→",
          color: "#00f5d4",
          target: { x: 340, y: 350 },
        },
        {
          id: "shift_green",
          condition: "pigment",
          pigment: "green",
          text: "PRESS 2 TO SHIFT TO GREEN PIGMENT",
          keyHint: "2",
          color: "#00e676",
          target: { x: 344, y: 306 },
        },
        {
          id: "flash_node",
          condition: "nodeActive",
          nodeId: "n1",
          text: "PRESS SPACE TO FLASH & ACTIVATE THE GREEN NODE",
          keyHint: "SPACE",
          color: "#00e676",
          target: { x: 344, y: 306 },
        },
        {
          id: "freeze_g1",
          condition: "gearFrozenOrPassed",
          gearId: "g1",
          passX: 650,
          text: "TIME SPACE WHEN THE SAFE GAP ALIGNS WITH THE PIERS",
          keyHint: "SPACE",
          color: "#00e676",
          target: { x: 565, y: 350 },
        },
        {
          id: "shift_blue",
          condition: "pigmentOrPassed",
          pigment: "blue",
          passX: 930,
          text: "PRESS 3 FOR BLUE PIGMENT TO SYNC THE NEXT GEAR",
          keyHint: "3",
          color: "#00bbf9",
          target: { x: 868, y: 350 },
        },
        {
          id: "exit",
          condition: "always",
          text: "FREEZE THE BLUE GEAR, CROSS THE VINE & ENTER THE EXIT PORTAL",
          keyHint: "SPACE → EXIT",
          color: "#f15bb5",
          target: { x: 1088, y: 350 },
        },
      ],
    },
  ];
})();
