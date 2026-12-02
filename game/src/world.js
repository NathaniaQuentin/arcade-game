// Starlight Salvage — the simulation. A salvage pilot clears waves of drift
// wraiths in a neon arena, banks salvage from the wrecks, and spends it on
// ship upgrades between waves. Score, combo, hull, wave, salvage and the
// boss all live here; render.js only paints what this state holds.
import {
  COMBO_MAX_MULT, COMBO_WINDOW, ENEMIES, H, INVULN_SECONDS, MAX_HULL,
  ORB_MAGNET_RADIUS, ORB_VALUE, PAINTS, PLAYER_BULLET_RADIUS,
  PLAYER_BULLET_SPEED, PLAYER_FIRE_INTERVAL, PLAYER_RADIUS, PLAYER_SPEED,
  POWERUPS, START_HULL, STEP, UPGRADES, W, WAVE_CLEAR_BONUS, upgradeCost,
} from './config.js';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_HIT = 4;
export const EVENT_PICKUP = 8;
export const EVENT_POWERUP = 16;
export const EVENT_WAVE = 32;
export const EVENT_BOSS = 64;
export const EVENT_OVER = 128;
export const EVENT_BUY = 256;
export const EVENT_DENY = 512;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    phase: 'title', // title | play | shop | over
    time: 0,
    score: 0,
    hiScore: 0,
    wave: 0,
    hull: START_HULL,
    maxHull: START_HULL,
    salvage: 0,
    combo: 0,
    comboTimer: 0,
    comboBest: 0,
    mult: 1,
    kills: 0,
    orbsBanked: 0,
    paint: PAINTS[0],
    upgrades: { hull: 0, cannon: 0, loader: 0, thrusters: 0, magnet: 0, booster: 0 },
    player: freshPlayer(),
    bullets: [],
    enemies: [],
    enemyBullets: [],
    orbs: [],
    powerups: [],
    particles: [],
    floats: [],
    spawnQueue: [],
    spawnTimer: 0,
    bossSpawnTimer: 0,
    message: '',
    messageT: 0,
    flashT: 0,
    demoT: 0,
    boss: null,
    overStats: null,
  };

  function freshPlayer() {
    return {
      x: W / 2, y: H / 2 + 80, vx: 0, vy: 0, angle: -Math.PI / 2,
      fireCd: 0, invuln: 0, shield: false, shieldT: 0, magnetT: 0, overdriveT: 0,
    };
  }

  function paintFor(id) {
    return PAINTS.find((p) => p.id === id) ?? PAINTS[0];
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, Math.PI * 2);
      const s = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: random.range(0.3, 0.7), maxLife: 0.7, color, size: random.range(2, 5),
      });
    }
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.1, maxLife: 1.1, color });
  }

  function addScore(base, x, y) {
    const gained = base * state.mult;
    state.score += gained;
    if (x !== undefined) floatText(x, y, `+${gained}`, '#ffe9a8');
    return gained;
  }

  function fireInterval() {
    const lvl = state.upgrades.loader;
    const base = PLAYER_FIRE_INTERVAL / (1 + 0.25 * lvl);
    return state.player.overdriveT > 0 ? base * 0.45 : base;
  }

  function playerSpeed() {
    return PLAYER_SPEED * (1 + 0.2 * state.upgrades.thrusters);
  }

  function magnetRadius() {
    const base = ORB_MAGNET_RADIUS * (1 + 0.6 * state.upgrades.magnet);
    return state.player.magnetT > 0 ? base * 3 : base;
  }

  function salvageValue() {
    return Math.round(ORB_VALUE * (1 + 0.5 * state.upgrades.booster));
  }

  function shotCount() {
    return 1 + state.upgrades.cannon;
  }

  function spawnEnemy(type, x, y) {
    const def = ENEMIES[type];
    const hp = type === 'leviathan' ? def.hp + 12 * state.wave : def.hp;
    const enemy = {
      type, x, y, vx: 0, vy: 0, hp, maxHp: hp, radius: def.radius,
      score: def.score, orbs: def.orbs, t: random.range(0, Math.PI * 2),
      shootCd: random.range(1.5, 2.8), wobble: random.range(0.5, 1.5),
    };
    state.enemies.push(enemy);
    if (type === 'leviathan') state.boss = enemy;
    return enemy;
  }

  function edgePoint() {
    const side = random.int(0, 3);
    const margin = 30;
    if (side === 0) return { x: random.range(margin, W - margin), y: margin };
    if (side === 1) return { x: random.range(margin, W - margin), y: H - margin };
    if (side === 2) return { x: margin, y: random.range(margin, H - margin) };
    return { x: W - margin, y: random.range(margin, H - margin) };
  }

  function buildWave(n) {
    const queue = [];
    const count = 8 + 3 * n;
    for (let i = 0; i < count; i += 1) {
      let type = 'drifter';
      const roll = random.next();
      if (n >= 3 && roll < 0.2) type = 'spinner';
      else if (n >= 2 && roll < 0.45) type = 'darter';
      queue.push(type);
    }
    // Shuffle so the wave never arrives in one predictable block.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = random.int(0, i);
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    if (n % 5 === 0) {
      queue.push('leviathan');
      for (let i = 0; i < 4; i += 1) queue.push('drifter');
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildWave(n);
    state.spawnTimer = 0.6;
    state.bossSpawnTimer = 4;
    state.message = n % 5 === 0 ? `WAVE ${n} — LEVIATHAN` : `WAVE ${n}`;
    state.messageT = 2.2;
  }

  function waveClear() {
    const bonus = WAVE_CLEAR_BONUS + 50 * state.wave;
    state.score += bonus;
    state.salvage += 20;
    state.orbsBanked += 0;
    floatText(W / 2, H / 2 - 40, `WAVE BONUS +${bonus}`, '#ffe9a8');
    state.phase = 'shop';
    state.message = `WAVE ${state.wave} CLEAR`;
    state.messageT = 2.5;
  }

  function dropLoot(enemy) {
    for (let i = 0; i < enemy.orbs; i += 1) {
      state.orbs.push({
        x: enemy.x + random.range(-14, 14), y: enemy.y + random.range(-14, 14),
        vx: random.range(-40, 40), vy: random.range(-40, 40),
        value: salvageValue(), life: 12, t: random.range(0, Math.PI * 2),
      });
    }
    const roll = random.next();
    if (enemy.type === 'leviathan' || roll < 0.12) {
      const kind = enemy.type === 'leviathan' ? random.pick(['shield', 'overdrive', 'bomb']) : random.pick(Object.keys(POWERUPS));
      state.powerups.push({ x: enemy.x, y: enemy.y, vx: 0, vy: 20, kind, life: 10, t: 0 });
    }
  }

  function killEnemy(index, events) {
    const enemy = state.enemies[index];
    state.enemies.splice(index, 1);
    if (enemy.type === 'leviathan') state.boss = null;
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    state.comboBest = Math.max(state.comboBest, state.combo);
    state.mult = Math.min(1 + Math.floor(state.combo / 5), COMBO_MAX_MULT);
    addScore(enemy.score, enemy.x, enemy.y);
    burst(enemy.x, enemy.y, enemy.type === 'leviathan' ? '#c05dff' : '#ff9d00', enemy.type === 'leviathan' ? 40 : 14, 260);
    dropLoot(enemy);
    return events | EVENT_KILL;
  }

  function damagePlayer(events) {
    const p = state.player;
    if (p.invuln > 0 || state.phase !== 'play') return events;
    if (p.shield) {
      p.shield = false;
      p.shieldT = 0;
      p.invuln = 1;
      burst(p.x, p.y, '#5dc8ff', 18, 220);
      floatText(p.x, p.y - 30, 'SHIELD DOWN', '#5dc8ff');
      return events | EVENT_HIT;
    }
    state.hull -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    p.invuln = INVULN_SECONDS;
    burst(p.x, p.y, '#ff5d5d', 26, 300);
    if (state.hull <= 0) {
      state.hull = 0;
      state.phase = 'over';
      state.hiScore = Math.max(state.hiScore, state.score);
      state.overStats = {
        score: state.score, wave: state.wave, kills: state.kills,
        comboBest: state.comboBest, orbsBanked: state.orbsBanked, salvage: state.salvage,
      };
      burst(p.x, p.y, '#ffd34d', 60, 380);
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function applyPowerup(kind, events) {
    const p = state.player;
    if (kind === 'shield') {
      p.shield = true;
      p.shieldT = 8;
      floatText(p.x, p.y - 34, 'SHIELD UP', '#5dc8ff');
    } else if (kind === 'magnet') {
      p.magnetT = 10;
      floatText(p.x, p.y - 34, 'MAGNET 10s', '#ffd34d');
    } else if (kind === 'overdrive') {
      p.overdriveT = 8;
      floatText(p.x, p.y - 34, 'OVERDRIVE!', '#ff5d5d');
    } else if (kind === 'bomb') {
      state.flashT = 0.35;
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const e = state.enemies[i];
        if (e.type !== 'leviathan') {
          state.enemies.splice(i, 1);
          state.kills += 1;
          addScore(e.score, e.x, e.y);
          burst(e.x, e.y, '#c05dff', 16, 300);
          dropLoot(e);
        }
      }
      floatText(p.x, p.y - 34, 'NOVA BOMB!', '#c05dff');
    }
    return events | EVENT_POWERUP;
  }

  function movePlayer(pad, dt) {
    const p = state.player;
    const speed = playerSpeed();
    let ax = 0;
    let ay = 0;
    if (pad.left) ax -= 1;
    if (pad.right) ax += 1;
    if (pad.up) ay -= 1;
    if (pad.down) ay += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      p.vx += (ax / len) * speed * 6 * dt;
      p.vy += (ay / len) * speed * 6 * dt;
    }
    p.vx *= Math.pow(0.0015, dt);
    p.vy *= Math.pow(0.0015, dt);
    const v = Math.hypot(p.vx, p.vy);
    const max = speed;
    if (v > max) {
      p.vx = (p.vx / v) * max;
      p.vy = (p.vy / v) * max;
    }
    p.x = Math.max(24, Math.min(W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(H - 24, p.y + p.vy * dt));
    // Aim follows the mouse; without a mouse yet, face the direction of travel.
    if (pad.aimSeen) {
      p.angle = Math.atan2(pad.aimY - p.y, pad.aimX - p.x);
    } else if (v > 20) {
      p.angle = Math.atan2(p.vy, p.vx);
    }
  }

  function fireBullets(pad, events) {
    const p = state.player;
    p.fireCd -= STEP;
    if (!pad.fire || p.fireCd > 0) return events;
    p.fireCd = fireInterval();
    const n = shotCount();
    for (let i = 0; i < n; i += 1) {
      const spread = (i - (n - 1) / 2) * 0.14;
      const a = p.angle + spread;
      state.bullets.push({
        x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 22,
        vx: Math.cos(a) * PLAYER_BULLET_SPEED, vy: Math.sin(a) * PLAYER_BULLET_SPEED,
        r: PLAYER_BULLET_RADIUS, life: 1.1,
      });
    }
    return events | EVENT_SHOOT;
  }

  function stepEnemies(dt, events) {
    const p = state.player;
    for (const e of state.enemies) {
      e.t += dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const def = ENEMIES[e.type];
      if (e.type === 'drifter') {
        const wob = Math.sin(e.t * 2.2) * 0.5;
        e.vx += ((dx / d) * def.speed + -dy / d * wob * 40 - e.vx) * dt * 2;
        e.vy += ((dy / d) * def.speed + dx / d * wob * 40 - e.vy) * dt * 2;
      } else if (e.type === 'darter') {
        const wob = Math.sin(e.t * 5 * e.wobble) * 120;
        e.vx = (dx / d) * def.speed + (-dy / d) * wob;
        e.vy = (dy / d) * def.speed + (dx / d) * wob;
      } else if (e.type === 'spinner') {
        e.vx += ((dx / d) * def.speed - e.vx) * dt * 1.5;
        e.vy += ((dy / d) * def.speed - e.vy) * dt * 1.5;
        e.shootCd -= dt;
        if (e.shootCd <= 0 && d < 560) {
          e.shootCd = 2.6;
          state.enemyBullets.push({
            x: e.x, y: e.y, vx: (dx / d) * 170, vy: (dy / d) * 170, r: 7, life: 5,
          });
        }
      } else if (e.type === 'leviathan') {
        e.vx += ((dx / d) * def.speed - e.vx) * dt;
        e.vy += ((dy / d) * def.speed - e.vy) * dt * 1;
        state.bossSpawnTimer -= dt;
        if (state.bossSpawnTimer <= 0 && state.enemies.length < 34) {
          state.bossSpawnTimer = 4;
          const a = random.range(0, Math.PI * 2);
          spawnEnemy('drifter', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70);
          spawnEnemy('drifter', e.x - Math.cos(a) * 70, e.y - Math.sin(a) * 70);
        }
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = Math.max(20, Math.min(W - 20, e.x));
      e.y = Math.max(20, Math.min(H - 20, e.y));
    }
    return events;
  }

  function stepBullets(dt, events) {
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.radius) * (b.r + e.radius)) {
          state.bullets.splice(i, 1);
          e.hp -= 1;
          burst(b.x, b.y, '#ffe9a8', 4, 140);
          if (e.hp <= 0) events = killEnemy(j, events);
          break;
        }
      }
    }
    return events;
  }

  function stepPickups(dt, events) {
    const p = state.player;
    const magnet = magnetRadius();
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const o = state.orbs[i];
      o.t += dt;
      o.life -= dt;
      const d2 = dist2(o.x, o.y, p.x, p.y);
      if (d2 < magnet * magnet) {
        const d = Math.sqrt(d2) || 1;
        const pull = 520 * (1 - d / (magnet * 1.4));
        o.vx += ((p.x - o.x) / d) * pull * dt * 6;
        o.vy += ((p.y - o.y) / d) * pull * dt * 6;
      }
      o.vx *= Math.pow(0.05, dt);
      o.vy *= Math.pow(0.05, dt);
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (d2 < 30 * 30) {
        state.orbs.splice(i, 1);
        state.salvage += o.value;
        state.orbsBanked += 1;
        state.score += 5 * state.mult;
        events |= EVENT_PICKUP;
      } else if (o.life <= 0) {
        state.orbs.splice(i, 1);
      }
    }
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.t += dt;
      u.life -= dt;
      u.y += u.vy * dt;
      if (u.y > H - 30) u.vy = -Math.abs(u.vy);
      if (u.y < 30) u.vy = Math.abs(u.vy);
      if (dist2(u.x, u.y, p.x, p.y) < 34 * 34) {
        state.powerups.splice(i, 1);
        events = applyPowerup(u.kind, events);
      } else if (u.life <= 0) {
        state.powerups.splice(i, 1);
      }
    }
    return events;
  }

  function stepHazards(dt, events) {
    const p = state.player;
    for (const e of state.enemies) {
      if (dist2(e.x, e.y, p.x, p.y) < (e.radius + PLAYER_RADIUS - 4) * (e.radius + PLAYER_RADIUS - 4)) {
        events = damagePlayer(events);
        // Knock the enemy back so one touch is not two.
        const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
        e.x = p.x + ((e.x - p.x) / d) * (e.radius + PLAYER_RADIUS + 8);
        e.y = p.y + ((e.y - p.y) / d) * (e.radius + PLAYER_RADIUS + 8);
        if (state.phase !== 'play') return events;
      }
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      if (dist2(b.x, b.y, p.x, p.y) < (b.r + PLAYER_RADIUS - 4) * (b.r + PLAYER_RADIUS - 4)) {
        state.enemyBullets.splice(i, 1);
        events = damagePlayer(events);
        if (state.phase !== 'play') return events;
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.02, dt);
      pt.vy *= Math.pow(0.02, dt);
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
  }

  function stepTimers(dt) {
    const p = state.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.shieldT > 0) {
      p.shieldT -= dt;
      if (p.shieldT <= 0) p.shield = false;
    }
    if (p.magnetT > 0) p.magnetT -= dt;
    if (p.overdriveT > 0) p.overdriveT -= dt;
    if (state.messageT > 0) state.messageT -= dt;
    if (state.flashT > 0) state.flashT -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.mult = 1;
      }
    }
  }

  // The title screen's attract mode: a ghost pilot flies a lazy loop, fires
  // at the nearest wraith, and wrecks burst into particles. No score, no
  // damage — it is a living backdrop for the logo.
  function demoStep(dt) {
    const p = state.player;
    state.demoT += dt;
    const cx = W / 2;
    const cy = H / 2 + 40;
    const tx = cx + Math.cos(state.demoT * 0.45) * 380;
    const ty = cy + Math.sin(state.demoT * 0.9) * 170;
    p.x += (tx - p.x) * dt * 2.2;
    p.y += (ty - p.y) * dt * 2.2;
    let nearest = null;
    let nearestD = Infinity;
    for (const e of state.enemies) {
      const d = dist2(e.x, e.y, p.x, p.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      p.angle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      const pad = { up: false, down: false, left: false, right: false, fire: true, aimX: nearest.x, aimY: nearest.y, aimSeen: true };
      fireBullets(pad, 0);
      stepBullets(dt, 0);
    }
    if (state.enemies.length < 7 && random.chance(dt * 1.2)) {
      const pt = edgePoint();
      spawnEnemy(random.pick(['drifter', 'drifter', 'darter']), pt.x, pt.y);
    }
    stepEnemies(dt, 0);
    stepParticles(dt);
    // Demo wrecks fade: orbs drift off and vanish without a bank.
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const o = state.orbs[i];
      o.life -= dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.life <= 0) state.orbs.splice(i, 1);
    }
  }

  function playStep(pad, dt) {
    let events = 0;
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = 0.55;
        const type = state.spawnQueue.shift();
        const pt = edgePoint();
        spawnEnemy(type, pt.x, pt.y);
        if (type === 'leviathan') events |= EVENT_BOSS;
      }
    }
    movePlayer(pad, dt);
    events = fireBullets(pad, events);
    events = stepEnemies(dt, events);
    events = stepBullets(dt, events);
    events = stepPickups(dt, events);
    events = stepHazards(dt, events);
    stepParticles(dt);
    stepTimers(dt);
    if (state.phase === 'play' && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      waveClear();
      events |= EVENT_WAVE;
    }
    return events;
  }

  function startGame() {
    state.phase = 'play';
    state.time = 0;
    state.score = 0;
    state.wave = 0;
    state.hull = START_HULL;
    state.maxHull = START_HULL;
    state.salvage = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.comboBest = 0;
    state.mult = 1;
    state.kills = 0;
    state.orbsBanked = 0;
    state.paint = paintFor('nova');
    state.upgrades = { hull: 0, cannon: 0, loader: 0, thrusters: 0, magnet: 0, booster: 0 };
    state.player = freshPlayer();
    state.bullets = [];
    state.enemies = [];
    state.enemyBullets = [];
    state.orbs = [];
    state.powerups = [];
    state.particles = [];
    state.floats = [];
    state.spawnQueue = [];
    state.boss = null;
    state.overStats = null;
    state.message = '';
    state.messageT = 0;
    state.flashT = 0;
    startWave(1);
  }

  function toTitle() {
    state.phase = 'title';
    state.score = 0;
    state.wave = 0;
    state.hull = START_HULL;
    state.maxHull = START_HULL;
    state.salvage = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    state.kills = 0;
    state.player = freshPlayer();
    state.bullets = [];
    state.enemies = [];
    state.enemyBullets = [];
    state.orbs = [];
    state.powerups = [];
    state.particles = [];
    state.floats = [];
    state.spawnQueue = [];
    state.boss = null;
    state.overStats = null;
    state.message = '';
    state.demoT = 0;
  }

  // Buy one shop upgrade. Returns 'bought', 'maxed' or 'poor'.
  function buyUpgrade(index) {
    const def = UPGRADES[index];
    if (!def || state.phase !== 'shop') return 'poor';
    const level = state.upgrades[def.id];
    if (level >= def.max) return 'maxed';
    const cost = upgradeCost(def, level);
    if (state.salvage < cost) return 'poor';
    state.salvage -= cost;
    state.upgrades[def.id] = level + 1;
    if (def.id === 'hull') {
      state.maxHull = Math.min(MAX_HULL, state.maxHull + 1);
      state.hull = Math.min(state.maxHull, state.hull + 1);
    }
    return 'bought';
  }

  function paintUnlocked(id) {
    const def = PAINTS.find((p) => p.id === id);
    return !!def && state.score >= def.unlock;
  }

  function selectPaint(id) {
    if (!paintUnlocked(id)) return false;
    state.paint = paintFor(id);
    return true;
  }

  function continueFromShop() {
    if (state.phase !== 'shop') return false;
    startWave(state.wave + 1);
    state.phase = 'play';
    return true;
  }

  // Screenshot staging, built on the real code paths: a real run that has
  // cleared wave 1 and is sitting in the shop with salvage to spend.
  function stageShop() {
    startGame();
    state.score = 12450;
    state.wave = 1;
    state.hull = 2;
    state.salvage = 185;
    state.combo = 7;
    state.mult = 2;
    state.kills = 23;
    state.upgrades = { hull: 0, cannon: 1, loader: 1, thrusters: 0, magnet: 1, booster: 0 };
    state.player = freshPlayer();
    state.player.x = W / 2;
    state.player.y = H - 130;
    burst(W / 2, H / 2, '#ff9d00', 10, 120);
    state.phase = 'shop';
    state.message = 'WAVE 1 CLEAR';
    state.messageT = 2.5;
  }

  // Screenshot staging for game over: a real run whose hull just hit zero.
  function stageOver() {
    startGame();
    state.score = 18750;
    state.wave = 4;
    state.kills = 61;
    state.comboBest = 14;
    state.orbsBanked = 88;
    state.salvage = 96;
    state.hull = 1;
    state.player.invuln = 0;
    damagePlayer(0);
  }

  return {
    state,
    startGame,
    toTitle,
    startWave,
    buyUpgrade,
    selectPaint,
    paintUnlocked,
    continueFromShop,
    stageShop,
    stageOver,
    fireInterval,
    playerSpeed,
    magnetRadius,
    salvageValue,
    shotCount,
    upgradeCost: (index) => {
      const def = UPGRADES[index];
      return def ? upgradeCost(def, state.upgrades[def.id]) : 0;
    },
    step(pad) {
      state.time += STEP;
      if (state.phase === 'title') {
        demoStep(STEP);
        return 0;
      }
      if (state.phase === 'play') return playStep(pad, STEP);
      if (state.phase === 'shop' || state.phase === 'over') {
        stepParticles(STEP);
        if (state.messageT > 0) state.messageT -= STEP;
        return 0;
      }
      return 0;
    },
  };
}
