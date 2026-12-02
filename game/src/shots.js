// The screenshot scenes behind ?shot=title|play|upgrade|over (with &seed=N).
// Each one plays the real game forward from a fresh run with scripted
// inputs, so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';

function emptyPad() {
  return { up: false, down: false, left: false, right: false, fire: false, aimX: 640, aimY: 200, aimSeen: true };
}

/** The pilot circles the arena, always firing at the nearest wraith, and
 *  sweeps up salvage orbs when no wraith is close. */
function huntPads(world, t) {
  const pad = emptyPad();
  const p = world.state.player;
  const enemies = world.state.enemies;
  let nearest = null;
  let nearestD = Infinity;
  for (const e of enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < nearestD) {
      nearestD = d;
      nearest = e;
    }
  }
  if (nearest) {
    pad.aimX = nearest.x;
    pad.aimY = nearest.y;
    pad.fire = true;
  }
  // Move toward the nearest wraith when it is far; when the field is clear
  // of close wraiths, detour to the nearest salvage orb instead.
  let tx = null;
  let ty = null;
  if (nearest && nearestD < 260 * 260) {
    tx = nearest.x;
    ty = nearest.y;
  } else {
    let orb = null;
    let orbD = Infinity;
    for (const o of world.state.orbs) {
      const dx = o.x - p.x;
      const dy = o.y - p.y;
      const d = dx * dx + dy * dy;
      if (d < orbD) {
        orbD = d;
        orb = o;
      }
    }
    if (orb) {
      tx = orb.x;
      ty = orb.y;
    } else if (nearest) {
      tx = nearest.x;
      ty = nearest.y;
    }
  }
  if (tx === null) {
    pad.left = Math.sin(t * 0.8) < 0;
    pad.right = Math.sin(t * 0.8) >= 0;
    pad.up = Math.cos(t * 0.6) < 0;
    return pad;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d > 260) {
    pad.right = dx > 30;
    pad.left = dx < -30;
    pad.down = dy > 30;
    pad.up = dy < -30;
  } else {
    pad.right = Math.sin(t * 1.7) > 0.3;
    pad.left = Math.sin(t * 1.7) < -0.3;
    pad.up = Math.cos(t * 1.3) > 0.4;
    pad.down = Math.cos(t * 1.3) < -0.4;
  }
  return pad;
}

function stepFor(world, seconds, padsFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(padsFn(world, i * STEP));
    if (world.state.phase === 'shop' || world.state.phase === 'over') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.startGame();
    // Seven seconds of real hunting: wraiths down, salvage on the floor,
    // combo alive, bullets in the air. If wave 1 falls, keep hunting into
    // wave 2 so the frame is busy, not an empty field.
    stepFor(world, 7, huntPads);
    if (world.state.phase === 'shop') {
      world.continueFromShop();
      stepFor(world, 4, huntPads);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'upgrade') {
    // A real run that cleared wave 1 and is spending salvage in the bay.
    world.stageShop();
    return { screen: SCREEN_SHOP };
  }
  if (name === 'over') {
    // A real run whose last hull just broke on wave 4.
    world.stageOver();
    return { screen: SCREEN_OVER };
  }
  // title: the attract demo flies behind the logo.
  world.toTitle();
  stepFor(world, 5, () => emptyPad());
  return { screen: SCREEN_TITLE };
}
