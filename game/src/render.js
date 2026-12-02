// Starlight Salvage — the canvas renderer. One 1280x720 scene, drawn in
// neon on deep space: the HUD (score top centre, wave top left, hull hearts
// top right), the title, the salvage-bay shop, pause and game over. All
// button rects are fixed constants so main.js can hit-test clicks exactly.
import { H, PAINTS, POWERUPS, UPGRADES, W, upgradeCost } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const TITLE_BUTTONS = [
  { id: 'start', x: 490, y: 470, w: 300, h: 56, label: 'START RUN' },
  { id: 'howto', x: 490, y: 538, w: 300, h: 56, label: 'HOW TO PLAY' },
];

export const OVER_BUTTONS = [
  { id: 'rematch', x: 440, y: 560, w: 190, h: 52, label: 'FLY AGAIN' },
  { id: 'menu', x: 650, y: 560, w: 190, h: 52, label: 'MENU' },
];

export const SHOP_CONTINUE = { id: 'continue', x: 490, y: 622, w: 300, h: 50, label: 'LAUNCH WAVE' };

export const SHOP_ROWS = UPGRADES.map((def, i) => ({
  id: def.id, index: i, x: 330, y: 212 + i * 55, w: 620, h: 48,
}));

export const SHOP_PAINTS = PAINTS.map((paint, i) => ({
  id: paint.id, x: 330 + i * 160, y: 570, w: 148, h: 40,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -5, -11, 0, -5);
  ctx.bezierCurveTo(5, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,93,93,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, x, y, angle, paint, scale, invuln, shield) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.scale(scale, scale);
  if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = paint.glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = paint.hull;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = paint.accent;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  // Engine flame.
  ctx.fillStyle = '#7dd7ff';
  ctx.shadowColor = '#7dd7ff';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-4, 12);
  ctx.lineTo(0, 20 + Math.random() * 4);
  ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(93,200,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#5dc8ff';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.type === 'drifter') {
    ctx.rotate(e.t * 0.8);
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#b06a00';
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'darter') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.shadowColor = '#ff2d55';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff5d7a';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'spinner') {
    ctx.rotate(e.t * 2.4);
    ctx.shadowColor = '#c05dff';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#d9a0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8a2dff';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      ctx.fillStyle = '#e3b3ff';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (e.radius - 4), Math.sin(a) * (e.radius - 4), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.type === 'leviathan') {
    ctx.rotate(Math.sin(e.t * 0.7) * 0.15);
    ctx.shadowColor = '#8a2dff';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#2a0a4a';
    ctx.strokeStyle = '#c05dff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath();
    ctx.arc(-18, -10, 9, 0, Math.PI * 2);
    ctx.arc(18, -10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e3b3ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 8, 26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // HP arc.
    ctx.strokeStyle = 'rgba(255,93,93,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * e.hp) / e.maxHp);
    ctx.stroke();
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, hover, opts = {}) {
  const active = hover === rect.id;
  ctx.save();
  ctx.fillStyle = opts.filled ? (active ? '#ffd34d' : '#e8a91c') : active ? 'rgba(255,211,77,0.22)' : 'rgba(255,211,77,0.08)';
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.shadowColor = active ? '#ff9d00' : 'transparent';
  ctx.shadowBlur = active ? 16 : 0;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = opts.filled ? '#1a0f00' : '#ffe9a8';
  ctx.font = `bold ${opts.small ? 16 : 20}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const stars = [];
  for (let i = 0; i < 140; i += 1) {
    stars.push({
      x: ((i * 373) % W) + ((i * 97) % 40),
      y: ((i * 211) % H) + ((i * 53) % 30),
      r: (i % 3) * 0.6 + 0.7,
      tw: (i % 5) * 0.7,
    });
  }
  const nebulae = [
    { x: 220, y: 150, r: 260, c: 'rgba(138,45,255,0.16)' },
    { x: 1060, y: 560, r: 300, c: 'rgba(45,125,255,0.14)' },
    { x: 700, y: 90, r: 200, c: 'rgba(255,157,0,0.12)' },
  ];

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0620');
    g.addColorStop(0.55, '#05030f');
    g.addColorStop(1, '#12081f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const n of nebulae) {
      const ng = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      ng.addColorStop(0, n.c);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const a = 0.5 + 0.45 * Math.abs(Math.sin(time * 0.6 + s.tw));
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
  }

  function drawHud(s) {
    // Score, top centre.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SCORE', W / 2, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 12;
    ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(s.score).padStart(6, '0'), W / 2, 58);
    ctx.shadowBlur = 0;
    // Wave, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WAVE', 28, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(s.wave), 28, 56);
    // Salvage bank under the wave.
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`⬡ ${s.salvage} SALVAGE`, 28, 84);
    // Hull hearts, top right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('HULL', W - 28, 26);
    for (let i = 0; i < s.maxHull; i += 1) {
      drawHeart(ctx, W - 40 - i * 30, 52, 22, i < s.hull, '#ff5d5d');
    }
    // Combo under the score.
    if (s.combo >= 2) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9d00';
      ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`COMBO x${s.mult}  (${s.combo} CHAIN)`, W / 2, 88);
      ctx.fillStyle = 'rgba(255,157,0,0.35)';
      ctx.fillRect(W / 2 - 60, 96, 120, 5);
      ctx.fillStyle = '#ff9d00';
      ctx.fillRect(W / 2 - 60, 96, 120 * Math.max(0, s.comboTimer / 4), 5);
    }
    // Boss health bar.
    if (s.boss) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e3b3ff';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('LEVIATHAN', W / 2, 122);
      ctx.fillStyle = 'rgba(192,93,255,0.3)';
      ctx.fillRect(W / 2 - 160, 130, 320, 10);
      ctx.fillStyle = '#c05dff';
      ctx.fillRect(W / 2 - 160, 130, 320 * (s.boss.hp / s.boss.maxHp), 10);
    }
    // Active power-up timers, bottom left.
    const p = s.player;
    if (p) {
      let y = H - 28;
      ctx.textAlign = 'left';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      if (p.shield) { ctx.fillStyle = '#5dc8ff'; ctx.fillText(`SHIELD ${Math.ceil(p.shieldT)}s`, 28, y); y -= 20; }
      if (p.magnetT > 0) { ctx.fillStyle = '#ffd34d'; ctx.fillText(`MAGNET ${Math.ceil(p.magnetT)}s`, 28, y); y -= 20; }
      if (p.overdriveT > 0) { ctx.fillStyle = '#ff5d5d'; ctx.fillText(`OVERDRIVE ${Math.ceil(p.overdriveT)}s`, 28, y); y -= 20; }
    }
    // Wave banner.
    if (s.messageT > 0 && s.message) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, s.messageT);
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ff9d00';
      ctx.shadowBlur = 18;
      ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(s.message, W / 2, H / 2 - 60);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWorld(s) {
    for (const o of s.orbs) {
      ctx.save();
      ctx.translate(o.x, o.y);
      const pulse = 1 + Math.sin(o.t * 6) * 0.15;
      ctx.rotate(o.t * 2);
      ctx.shadowColor = '#ffd34d';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(-4 * pulse, -4 * pulse, 8 * pulse, 8 * pulse);
      ctx.restore();
    }
    for (const u of s.powerups) {
      const def = POWERUPS[u.kind];
      ctx.save();
      ctx.translate(u.x, u.y + Math.sin(u.t * 3) * 3);
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(5,3,15,0.9)';
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(u.kind === 'overdrive' ? 'OVR' : u.kind === 'magnet' ? 'MAG' : u.kind === 'shield' ? 'SHD' : 'NOVA', 0, 0);
      ctx.restore();
    }
    for (const e of s.enemies) drawEnemy(ctx, e, s.time);
    for (const b of s.enemyBullets) {
      ctx.save();
      ctx.shadowColor = '#ff2d55';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff5d7a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const b of s.bullets) {
      ctx.save();
      ctx.shadowColor = '#ffe9a8';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = 'rgba(255,233,168,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // The ship is gone once the run is over: it blew up, only wreckage stays.
    if (s.player && s.phase !== 'over') {
      const p = s.player;
      drawShip(ctx, p.x, p.y, p.angle, s.paint, 1.15, p.invuln, p.shield);
    }
    for (const pt of s.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
    for (const f of s.floats) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
    if (s.flashT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.7, s.flashT * 2);
      ctx.fillStyle = '#e3b3ff';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function drawTitle(s, opts) {
    drawWorld(s);
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,15,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 26;
    ctx.font = 'bold 74px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('STARLIGHT', W / 2, 190);
    ctx.fillText('SALVAGE', W / 2, 268);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#b3e5ff';
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Blast the drift wraiths. Bank the salvage. Buy the upgrades. Survive the waves.', W / 2, 316);
    if (s.hiScore > 0) {
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST  ${String(s.hiScore).padStart(6, '0')}`, W / 2, 352);
    }
    for (const btn of TITLE_BUTTONS) drawButton(ctx, btn, btn.label, opts.hover, { filled: btn.id === 'start' });
    ctx.fillStyle = 'rgba(255,233,168,0.8)';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WASD / arrows to fly · mouse to aim · hold click or Space to fire · P pause · M mute', W / 2, 622);
    ctx.fillText('Collect ⬡ salvage · chain kills for combo multipliers · a Leviathan waits every 5th wave', W / 2, 648);
    if (opts.showHelp) {
      ctx.fillStyle = 'rgba(5,3,15,0.92)';
      ctx.fillRect(290, 130, 700, 440);
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.strokeRect(290, 130, 700, 440);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('HOW TO PLAY', W / 2, 176);
      ctx.fillStyle = '#e8e0ff';
      ctx.font = '17px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      const lines = [
        'Fly with WASD or the arrow keys. Aim with the mouse,',
        'hold click or Space to fire your salvage cannon.',
        '',
        'Wraiths drop ⬡ salvage orbs. Grab them to fill your bank',
        'and chain kills to raise your combo multiplier (up to x8).',
        '',
        'Between waves the Salvage Bay opens: spend salvage on',
        'hull, cannons, thrusters and magnets, and unlock new',
        'ship paints at 10,000 / 25,000 / 50,000 points.',
        '',
        'Power-ups drop from wrecks: Shield, Magnet, Overdrive',
        'and the Nova Bomb, which clears the whole screen.',
        '',
        'You have 3 hull. A Leviathan boss guards every 5th wave.',
        '',
        'Click anywhere to go back.',
      ];
      lines.forEach((line, i) => ctx.fillText(line, 330, 214 + i * 24));
      ctx.textAlign = 'center';
    }
    ctx.restore();
  }

  function drawShop(s, opts) {
    drawWorld(s);
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,15,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 16;
    ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SALVAGE BAY', W / 2, 84);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`⬡ ${s.salvage} SALVAGE   ·   SCORE ${String(s.score).padStart(6, '0')}   ·   NEXT: WAVE ${s.wave + 1}`, W / 2, 118);
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Click an upgrade or press 1–6 to buy · click a paint to fly it · press Enter to launch the next wave', W / 2, 146);
    UPGRADES.forEach((def, i) => {
      const row = SHOP_ROWS[i];
      const level = s.upgrades[def.id];
      const maxed = level >= def.max;
      const cost = upgradeCost(def, level);
      const afford = s.salvage >= cost;
      const hover = opts.hover === def.id;
      ctx.save();
      ctx.fillStyle = hover ? 'rgba(255,211,77,0.16)' : 'rgba(255,211,77,0.05)';
      ctx.strokeStyle = maxed ? 'rgba(255,233,168,0.3)' : afford ? '#ffd34d' : 'rgba(255,233,168,0.25)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, row.x, row.y, row.w, row.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = maxed ? 'rgba(255,233,168,0.55)' : '#ffe9a8';
      ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${i + 1}. ${def.name}`, row.x + 14, row.y + 20);
      ctx.fillStyle = 'rgba(232,224,255,0.85)';
      ctx.font = '14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(def.desc, row.x + 14, row.y + 39);
      // Level pips.
      for (let p = 0; p < def.max; p += 1) {
        ctx.fillStyle = p < level ? '#ffd34d' : 'rgba(255,233,168,0.25)';
        ctx.beginPath();
        ctx.arc(row.x + row.w - 150 + p * 18, row.y + 24, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = maxed ? 'rgba(255,233,168,0.55)' : afford ? '#ffd34d' : '#ff8d8d';
      ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(maxed ? 'MAX' : `⬡ ${cost}`, row.x + row.w - 14, row.y + 30);
      ctx.restore();
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SHIP PAINT', 330, 560);
    PAINTS.forEach((paint, i) => {
      const rect = SHOP_PAINTS[i];
      const unlocked = s.score >= paint.unlock;
      const selected = s.paint.id === paint.id;
      ctx.save();
      ctx.fillStyle = selected ? 'rgba(255,211,77,0.25)' : 'rgba(255,211,77,0.06)';
      ctx.strokeStyle = selected ? '#ffd34d' : 'rgba(255,233,168,0.3)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = unlocked ? paint.hull : 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(rect.x + 18, rect.y + 8);
      ctx.lineTo(rect.x + 28, rect.y + 30);
      ctx.lineTo(rect.x + 8, rect.y + 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = unlocked ? '#ffe9a8' : 'rgba(255,255,255,0.4)';
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(unlocked ? paint.name : `🔒 ${paint.unlock.toLocaleString('en-US')}`, rect.x + 36, rect.y + 26);
      ctx.restore();
    });
    drawButton(ctx, SHOP_CONTINUE, SHOP_CONTINUE.label, opts.hover, { filled: true });
    ctx.restore();
  }

  function drawOver(s, opts) {
    drawWorld(s);
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,15,0.68)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d5d';
    ctx.shadowColor = '#ff2d55';
    ctx.shadowBlur = 24;
    ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('GAME OVER', W / 2, 168);
    ctx.shadowBlur = 0;
    const stats = s.overStats ?? { score: s.score, wave: s.wave, kills: s.kills, comboBest: s.comboBest, orbsBanked: s.orbsBanked, salvage: s.salvage };
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', W / 2, 216);
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 16;
    ctx.font = 'bold 58px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(stats.score).padStart(6, '0'), W / 2, 280);
    ctx.shadowBlur = 0;
    if (stats.score >= s.hiScore && stats.score > 0) {
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', W / 2, 316);
    }
    const rows = [
      ['WAVE REACHED', String(stats.wave)],
      ['WRAITHS DOWN', String(stats.kills)],
      ['BEST COMBO', `${stats.comboBest} CHAIN`],
      ['SALVAGE BANKED', `⬡ ${stats.orbsBanked}`],
    ];
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    rows.forEach(([label, value], i) => {
      const y = 372 + i * 34;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,233,168,0.75)';
      ctx.fillText(label, W / 2 - 20, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(value, W / 2 + 20, y);
    });
    for (const btn of OVER_BUTTONS) drawButton(ctx, btn, btn.label, opts.hover, { filled: btn.id === 'rematch' });
    ctx.fillStyle = 'rgba(255,233,168,0.8)';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press Space to fly again · P to pause · M to mute', W / 2, 648);
    ctx.restore();
  }

  function drawPaused(s) {
    drawWorld(s);
    drawHud(s);
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,15,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 20;
    ctx.font = 'bold 56px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, 340);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P or click to keep flying', W / 2, 384);
    ctx.restore();
  }

  return {
    draw(s, screen, opts) {
      drawBackground(s.time);
      if (screen === SCREEN_TITLE) drawTitle(s, opts);
      else if (screen === SCREEN_SHOP) drawShop(s, opts);
      else if (screen === SCREEN_OVER) drawOver(s, opts);
      else if (screen === SCREEN_PAUSED) drawPaused(s);
      else {
        drawWorld(s);
        drawHud(s);
      }
    },
  };
}
