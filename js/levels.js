(function (global) {
  "use strict";

  const PROGRESS_STORAGE_KEY = "mycelium_collimator_progress_v1";

  const LEVELS = [
    {
      id: 1,
      code: "LEVEL 1",
      name: "Fungal Training Grounds",
      difficulty: "Easy",
      difficultyClass: "difficulty-easy",
      description:
        "Learn how the hyphae collimator emits parallel sporelight rays. Redirect them off crystal bumpers into the target aperture while avoiding dormant spores.",
      timeLimit: null, // No countdown in Level 1
      minBounces: 1,
      lockDuration: 0.45,
      collimator: {
        x: 180,
        y: 505,
        radius: 34,
        angle: -0.18,
        beamCount: 3,
        spacing: 22
      },
      target: {
        x: 1055,
        y: 210,
        angle: (3 * Math.PI) / 4, // Facing down-left
        width: 140
      },
      bumpers: [
        {
          id: "static-1",
          label: "Anchored Crystal",
          x: 470,
          y: 215,
          length: 250,
          angle: 0,
          movable: false
        },
        {
          id: "movable-1",
          label: "Crystal Bumper",
          x: 720,
          y: 410,
          length: 220,
          angle: 0.55,
          movable: true
        }
      ],
      spores: [
        { id: "s1", x: 380, y: 465, r: 40, motion: null },
        { id: "s2", x: 855, y: 250, r: 40, motion: null },
        { id: "s3", x: 605, y: 535, r: 44, motion: null }
      ],
      decorMushrooms: [
        { x: 110, y: 650, scale: 1.15, hue: "cyan" },
        { x: 250, y: 660, scale: 0.85, hue: "green" },
        { x: 1140, y: 655, scale: 1.25, hue: "purple" },
        { x: 960, y: 665, scale: 0.9, hue: "cyan" },
        { x: 560, y: 115, scale: 0.75, hue: "purple", inverted: true },
        { x: 820, y: 112, scale: 0.85, hue: "green", inverted: true }
      ],
      tutorialHints: {
        initial: "Tutorial: Drag the Collimator ring (left) upward to bounce beams off the upper crystal.",
        hitFirstBumper: "Great! Now drag & rotate the lower Crystal Bumper to aim beams into the Target Aperture.",
        partialTarget: "Almost there! Fine-tune the angle until all 3 parallel beams enter the aperture.",
        directBlocked: "Direct rays are blocked! Bounce beams off a crystal bumper first.",
        sporeHit: "Dormant spore dead-end! Steer beams away from purple spore clusters.",
        locking: "Hold steady! Synchronizing mycelium resonance..."
      }
    },
    {
      id: 2,
      code: "LEVEL 2",
      name: "The Deep Mycelium",
      difficulty: "Challenging",
      difficultyClass: "difficulty-hard",
      description:
        "Navigate patrolling dormant spores and chain at least three indirect crystal reflections before the bioluminescent surge expires.",
      timeLimit: 95,
      minBounces: 3,
      lockDuration: 0.45,
      collimator: {
        x: 150,
        y: 175,
        radius: 34,
        angle: 0,
        beamCount: 3,
        spacing: 18
      },
      target: {
        x: 975,
        y: 185,
