// Starlight Salvage — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between title, play, shop, paused and game-over
// screens. ?shot=title|play|upgrade|over (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUY, EVENT_DENY, EVENT_HIT, EVENT_KILL, EVENT_OVER, EVENT_PICKUP,
  EVENT_POWERUP, EVENT_SHOOT, EVENT_WAVE, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  OVER_BUTTONS, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP,
  SCREEN_TITLE, SHOP_CONTINUE, SHOP_PAINTS, SHOP_ROWS, TITLE_BUTTONS,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

const HI_KEY = 'starlight-salvage-hiscore';
try {
  const saved = Number.parseInt(window.localStorage.getItem(HI_KEY) ?? '', 10);
  if (Number.isInteger(saved) && saved > 0) world.state.hiScore = saved;
} catch {
  // Storage unavailable (private mode, file://): the run still plays.
}

function saveHiScore() {
  try {
    window.localStorage.setItem(HI_KEY, String(world.state.hiScore));
  } catch {
    // Ignore: the score still shows on screen.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { muted: false, showHelp: false, hover: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function inRect(click, rect) {
  return click && click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let showHelp = false;
  let hover = null;
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    audio.unlock();
    audio.click();
    world.startGame();
    screen = SCREEN_PLAY;
    audio.wave();
    announce('Wave 1. Blast the wraiths, bank the salvage!');
  }

  function shopBuy(index) {
    const result = world.buyUpgrade(index);
    if (result === 'bought') {
      audio.buy();
      announce('Upgrade bought.');
    } else {
      audio.deny();
      announce(result === 'maxed' ? 'That upgrade is maxed out.' : 'Not enough salvage.');
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        if (showHelp) {
          showHelp = false;
          announce('Starlight Salvage. Choose a mode.');
          continue;
        }
        for (const btn of TITLE_BUTTONS) {
          if (inRect(click, btn)) {
            if (btn.id === 'start') startRun();
            else if (btn.id === 'howto') {
              showHelp = true;
              audio.click();
              announce('How to play. Click anywhere to go back.');
            }
          }
        }
      } else if (screen === SCREEN_SHOP) {
        let handled = false;
        for (const row of SHOP_ROWS) {
          if (inRect(click, row)) {
            shopBuy(row.index);
            handled = true;
          }
        }
        for (const paint of SHOP_PAINTS) {
          if (inRect(click, paint)) {
            if (world.selectPaint(paint.id)) {
              audio.click();
              announce('New ship paint.');
            } else {
              audio.deny();
              announce('That paint is still locked.');
            }
            handled = true;
          }
        }
        if (!handled && inRect(click, SHOP_CONTINUE)) {
          audio.click();
          world.continueFromShop();
          screen = SCREEN_PLAY;
          audio.wave();
          announce(`Wave ${world.state.wave}.`);
        }
      } else if (screen === SCREEN_OVER) {
        for (const btn of OVER_BUTTONS) {
          if (inRect(click, btn)) {
            if (btn.id === 'rematch') startRun();
            else if (btn.id === 'menu') {
              world.toTitle();
              screen = SCREEN_TITLE;
              announce('Starlight Salvage. Choose a mode.');
            }
          }
        }
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.bits & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions.bits & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (screen === SCREEN_SHOP && actions.shopBuy >= 0) shopBuy(actions.shopBuy);
    if (actions.bits & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE && !showHelp) startRun();
      else if (screen === SCREEN_TITLE && showHelp) showHelp = false;
      else if (screen === SCREEN_SHOP) {
        world.continueFromShop();
        screen = SCREEN_PLAY;
        audio.wave();
        announce(`Wave ${world.state.wave}.`);
      } else if (screen === SCREEN_OVER) startRun();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function playEvents(events) {
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_KILL) audio.explode(false);
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_PICKUP) audio.pickup(world.state.combo);
    if (events & EVENT_POWERUP) audio.powerup();
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_OVER) {
      audio.gameOver();
      saveHiScore();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = world.step(input.takePad());
        playEvents(events);
        accumulator -= STEP;
        if (world.state.phase === 'shop') {
          screen = SCREEN_SHOP;
          announce('Wave clear! Spend your salvage in the bay.');
          break;
        }
        if (world.state.phase === 'over') {
          screen = SCREEN_OVER;
          saveHiScore();
          announce(`Game over. Final score ${world.state.score}. Press Space to fly again.`);
          break;
        }
      }
      audio.tickMusic(STEP, true);
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) world.step(input.takePad());
      else if (screen === SCREEN_OVER || screen === SCREEN_SHOP) world.step(input.takePad());
      audio.tickMusic(STEP, false);
    }
    renderer.draw(world.state, screen, { muted, showHelp, hover });
  }

  // Hover highlight for the buttons.
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    const buttons = screen === SCREEN_TITLE ? TITLE_BUTTONS : screen === SCREEN_OVER ? OVER_BUTTONS : [];
    hover = null;
    for (const btn of buttons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) hover = btn.id;
    }
    if (screen === SCREEN_SHOP) {
      for (const row of SHOP_ROWS) {
        if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) hover = row.id;
      }
      if (inRect({ x, y }, SHOP_CONTINUE)) hover = SHOP_CONTINUE.id;
    }
  });

  // Leaving the tab pauses a running game rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Salvage. Blast wraiths, bank salvage, buy upgrades. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
