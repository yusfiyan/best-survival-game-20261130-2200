// LAST LIGHT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, margin: 44 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 36 s of daylight, 36 s of night. Survive 5 nights; dawn of day 6 is rescue. */
export const DAY_LENGTH = 72;
export const DAY_PART = 36;
export const NIGHTS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 230,
  swingRange: 78,
  swingArc: 1.9,
  swingTime: 0.45,
  invulnerable: 1.0,
  gatherRange: 56,
};

export const FIRE = {
  x: 640,
  y: 360,
  startFuel: 70,
  /** Fuel drained per second, by level: a bigger fire burns slower. */
  drain: [0, 0.55, 0.45, 0.35],
  /** Light radius at full fuel, by level; a dying fire shrinks toward a third of it. */
  light: [0, 150, 210, 270],
  feedFuel: 20,
  feedWood: 1,
  relightWood: 3,
  relightFuel: 35,
  upgradeWood: 5,
  maxLevel: 3,
  /** Standing close to the fire warms and heals this fast. */
  healPerSecond: 1.5,
  warmRadius: 170,
};

export const TORCH = { wood: 2, seconds: 60, light: 120, wolfKeepAway: 130 };

export const SNARE = { wood: 3, max: 2, catchMin: 18, catchMax: 30, meat: 2 };

export const FOOD = {
  berry: 10,
  mushroom: 8,
  meat: 15,
  meal: 40,
};

export const HUNGER = { drainDay: 0.35, drainNight: 0.55, starvePerSecond: 2 };
export const COLD = { grace: 8, perSecond: 1 };

export const WOLF = {
  radius: 15,
  speed: 115,
  hp: 2,
  bite: 12,
  biteCooldown: 1.2,
  meat: 2,
  /** Wolves will not step inside a light brighter than this radius around the fire. */
  lightEdge: 24,
};

export const WORLD_GEN = {
  trees: 14,
  rocks: 6,
  bushes: 8,
  mushrooms: 6,
  sticks: 6,
  treeHp: 3,
  treeWoodPerHit: 1,
  treeWoodOnFall: 2,
  rockHp: 2,
  rockStonePerHit: 1,
  rockStoneOnFall: 1,
  bushBerries: 3,
  mushroomCount: 2,
  /** Each dawn, this many sticks appear and each bush/mushroom regrows one. */
  dawnSticks: 3,
};

/** Wolves per night: night 1 brings 1, then one more every two nights, at most 5. */
export function wolvesForNight(night) {
  return Math.min(1 + Math.floor(night / 2), 5);
}

export const SCORE = { perDay: 100, perGathered: 5, perWolf: 25, perMeal: 10, perFireLevel: 20 };

export const PALETTE = {
  backdrop: '#0b0e14',
  grass: '#4a7a3a',
  grassDark: '#437033',
  grassLight: '#50823f',
  dirt: '#8a6b46',
  dirtDark: '#77592f',
  clearing: '#9c7c50',
  pine: '#1e4d2a',
  pineDark: '#163d20',
  pineTrunk: '#5a3d24',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  bush: '#2f6b2a',
  berry: '#d43d4f',
  mushroomCap: '#c94f38',
  mushroomStem: '#e8dcc0',
  flower: '#e8b64c',
  player: '#e8c46a',
  playerDark: '#8a6d2f',
  cloak: '#3d5a8a',
  wolf: '#2b2b33',
  wolfDark: '#1c1c22',
  wolfEye: '#ffb347',
  fireCore: '#ffd23e',
  fireMid: '#ff7b2e',
  fireOuter: '#d63c1e',
  ember: '#ff9a3d',
  smoke: '#9aa0a8',
  night: '#070a1c',
  dusk: '#2a1e3f',
  dawn: '#e8a05c',
  panel: '#1a1f2b',
  panelEdge: '#3a4356',
  text: '#f2ead8',
  muted: '#b8b09a',
  health: '#e84a4a',
  hunger: '#e8a13c',
  fuel: '#ff7b2e',
  wood: '#a0714a',
  stone: '#9a9aa2',
  good: '#7ec850',
  warn: '#ffb347',
  danger: '#ff5a4a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'last-light.best-nights';
