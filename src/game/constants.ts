export const Const = {
  PW: 480,
  PH: 270,
  WORLD_W: 960,
  GROUND_Y: 238,
  ANCHORS: [
    { x: 130, y: 76 },
    { x: 300, y: 52 },
    { x: 480, y: 68 },
    { x: 660, y: 52 },
    { x: 830, y: 76 },
  ],
  BRAZIERS: [75, 340, 620, 885],
} as const;

// DEV_ONLY: set false or remove after Dark Ashura Phase 2 balance tuning
export const DEV_ASHURA_P2_ENABLED = false;
