// Starlight Salvage — tuning constants. One place for every number the
// world simulation uses, so balance changes stay small and reviewable.
export const STEP = 1 / 60;
export const W = 1280;
export const H = 720;

export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED = 300;
export const PLAYER_FIRE_INTERVAL = 0.22;
export const PLAYER_BULLET_SPEED = 640;
export const PLAYER_BULLET_RADIUS = 5;
export const START_HULL = 3;
export const MAX_HULL = 6;
export const INVULN_SECONDS = 1.6;
export const COMBO_WINDOW = 4; // seconds a kill chain stays alive
export const COMBO_MAX_MULT = 8;
export const WAVE_CLEAR_BONUS = 250;
export const ORB_VALUE = 5; // salvage per orb
export const ORB_MAGNET_RADIUS = 90;

// Ship paints: unlocked by lifetime score milestones, picked in the shop.
export const PAINTS = [
  { id: 'nova', name: 'Nova Gold', unlock: 0, hull: '#ffd34d', glow: '#ff9d00', accent: '#ffe9a8' },
  { id: 'ember', name: 'Ember Red', unlock: 10000, hull: '#ff5d5d', glow: '#ff2d55', accent: '#ffb3a0' },
  { id: 'frost', name: 'Frost Blue', unlock: 25000, hull: '#5dc8ff', glow: '#2d7dff', accent: '#b3e5ff' },
  { id: 'void', name: 'Void Violet', unlock: 50000, hull: '#c05dff', glow: '#8a2dff', accent: '#e3b3ff' },
];

// The shop: six upgrades, each bought again and again at a rising price.
export const UPGRADES = [
  { id: 'hull', name: 'Hull Plating', desc: '+1 max hull, repairs 1', base: 60, max: 3 },
  { id: 'cannon', name: 'Twin Cannon', desc: '+1 shot per volley', base: 120, max: 2 },
  { id: 'loader', name: 'Rapid Loader', desc: '+25% fire rate', base: 80, max: 4 },
  { id: 'thrusters', name: 'Ion Thrusters', desc: '+20% ship speed', base: 60, max: 3 },
  { id: 'magnet', name: 'Magnet Coil', desc: '+60% pickup radius', base: 50, max: 3 },
  { id: 'booster', name: 'Salvage Booster', desc: '+50% salvage value', base: 70, max: 3 },
];

export function upgradeCost(def, level) {
  return Math.round(def.base * (1 + 0.6 * level));
}

// Enemy roster. hp, speed, score and radius; behaviour lives in world.js.
export const ENEMIES = {
  drifter: { hp: 1, speed: 62, score: 50, radius: 18, orbs: 1 },
  darter: { hp: 1, speed: 165, score: 100, radius: 14, orbs: 1 },
  spinner: { hp: 3, speed: 88, score: 200, radius: 20, orbs: 2 },
  leviathan: { hp: 70, speed: 42, score: 2000, radius: 64, orbs: 8 },
};

export const POWERUPS = {
  shield: { label: 'SHIELD', color: '#5dc8ff' },
  magnet: { label: 'MAGNET', color: '#ffd34d' },
  overdrive: { label: 'OVERDRIVE', color: '#ff5d5d' },
  bomb: { label: 'NOVA BOMB', color: '#c05dff' },
};
