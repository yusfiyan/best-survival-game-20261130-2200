// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. The meadow is pre-rendered once to an offscreen canvas; night is
// a dark overlay with radial holes cut around the fire, the torch and the lantern, so
// the light is the thing the player tends. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { DAY_LENGTH, DAY_PART, FIELD, FONT, NIGHTS_TO_WIN, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };

/** A deterministic hash of two integers, for the meadow's grass texture. */
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const darkCtx = dark.getContext('2d');
  const terrain = document.createElement('canvas');
  terrain.width = FIELD.width;
  terrain.height = FIELD.height;
  buildTerrain(terrain.getContext('2d'));

  const dayLabel = cachedLabel('DAY ');
  const nightLabel = cachedLabel('NIGHT ');
  const healthLabel = cachedLabel('');
  const hungerLabel = cachedLabel('');
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best: ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function buildTerrain(ctx) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let gx = 0; gx < FIELD.width / 16; gx += 1) {
      for (let gy = 0; gy < FIELD.height / 16; gy += 1) {
        const h = hash2(gx, gy);
        if (h < 0.22) {
          ctx.fillStyle = h < 0.11 ? PALETTE.grassDark : PALETTE.grassLight;
          ctx.fillRect(gx * 16, gy * 16, 16, 16);
        }
      }
    }
    // Wildflowers.
    for (let i = 0; i < 90; i += 1) {
      const x = 60 + hash2(i, 7) * (FIELD.width - 120);
      const y = 60 + hash2(i, 13) * (FIELD.height - 120);
      ctx.fillStyle = PALETTE.flower;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // The clearing: packed dirt around the campfire.
    ctx.fillStyle = PALETTE.clearing;
    ctx.beginPath();
    ctx.ellipse(640, 360, 150, 110, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(640, 360, 105, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    // The dark forest hemming the meadow in.
    ctx.fillStyle = PALETTE.pineDark;
    ctx.fillRect(0, 0, FIELD.width, FIELD.margin);
    ctx.fillRect(0, FIELD.height - FIELD.margin, FIELD.width, FIELD.margin);
    ctx.fillRect(0, 0, FIELD.margin, FIELD.height);
    ctx.fillRect(FIELD.width - FIELD.margin, 0, FIELD.margin, FIELD.height);
    for (let x = 8; x < FIELD.width; x += 34) {
      drawPineSilhouette(ctx, x, 18);
      drawPineSilhouette(ctx, x + 17, FIELD.height - 18);
    }
    for (let y = 40; y < FIELD.height; y += 34) {
      drawPineSilhouette(ctx, 18, y);
      drawPineSilhouette(ctx, FIELD.width - 18, y + 17);
    }
  }

  function drawPineSilhouette(ctx, x, y) {
    ctx.fillStyle = PALETTE.pine;
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x - 13, y + 10);
    ctx.lineTo(x + 13, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawPine(ctx, t, time) {
    const sway = Math.sin(time * 0.9 + t.sway) * 2;
    ctx.fillStyle = PALETTE.pineTrunk;
    ctx.fillRect(t.x - 4, t.y - 6, 8, 16);
    ctx.fillStyle = PALETTE.pine;
    ctx.beginPath();
    ctx.moveTo(t.x + sway, t.y - 58);
    ctx.lineTo(t.x - 24, t.y - 6);
    ctx.lineTo(t.x + 24, t.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(t.x + sway, t.y - 40);
    ctx.lineTo(t.x - 17, t.y - 2);
    ctx.lineTo(t.x + 17, t.y - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawRock(ctx, r) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(r.x + 2, r.y + 3, 24, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 22, 15, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5b5bc';
    ctx.beginPath();
    ctx.ellipse(r.x - 6, r.y - 5, 8, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBush(ctx, b) {
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(b.x - 10, b.y, 13, 0, Math.PI * 2);
    ctx.arc(b.x + 10, b.y, 13, 0, Math.PI * 2);
    ctx.arc(b.x, b.y - 8, 14, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < b.berries; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 11, b.y - 4 + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMushroom(ctx, m) {
    for (let i = 0; i < m.count; i += 1) {
      const x = m.x + (i - (m.count - 1) / 2) * 14;
      ctx.fillStyle = PALETTE.mushroomStem;
      ctx.fillRect(x - 2.5, m.y - 8, 5, 9);
      ctx.fillStyle = PALETTE.mushroomCap;
      ctx.beginPath();
      ctx.arc(x, m.y - 8, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(x - 4, m.y - 12, 2, 2);
      ctx.fillRect(x + 2, m.y - 13, 2, 2);
    }
  }

  function drawStick(ctx, s) {
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 4);
    ctx.lineTo(s.x + 10, s.y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y - 7);
    ctx.lineTo(s.x + 8, s.y + 6);
    ctx.stroke();
  }

  function drawSnare(ctx, s) {
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 14, s.y);
    ctx.lineTo(s.x + 14, s.y);
    ctx.moveTo(s.x, s.y - 14);
    ctx.lineTo(s.x, s.y + 14);
    ctx.stroke();
    if (s.caught) {
      ctx.fillStyle = '#c9b18a';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9b18a';
      ctx.beginPath();
      ctx.ellipse(s.x - 6, s.y - 8, 3, 6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(s.x + 2, s.y - 8, 3, 6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFire(ctx, fire, time) {
    const flick = Math.sin(time * 11) * 2 + Math.sin(time * 23 + 1) * 1.5;
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fire.x + Math.cos(a) * 26, fire.y + Math.sin(a) * 26, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!fire.lit) {
      ctx.strokeStyle = '#5a3d24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fire.x - 14, fire.y + 6);
      ctx.lineTo(fire.x + 14, fire.y - 4);
      ctx.moveTo(fire.x - 12, fire.y - 6);
      ctx.lineTo(fire.x + 12, fire.y + 8);
      ctx.stroke();
      return;
    }
    // Logs.
    ctx.strokeStyle = '#4a2f1c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fire.x - 15, fire.y + 8);
    ctx.lineTo(fire.x + 15, fire.y - 2);
    ctx.moveTo(fire.x - 15, fire.y - 2);
    ctx.lineTo(fire.x + 15, fire.y + 8);
    ctx.stroke();
    // Flames, three layers, the outer one flickering.
    const h = 34 + fire.level * 8 + flick;
    ctx.fillStyle = PALETTE.fireOuter;
    ctx.beginPath();
    ctx.moveTo(fire.x - 16, fire.y + 8);
    ctx.quadraticCurveTo(fire.x - 20, fire.y - h * 0.6, fire.x + flick, fire.y - h);
    ctx.quadraticCurveTo(fire.x + 20, fire.y - h * 0.6, fire.x + 16, fire.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(fire.x - 11, fire.y + 8);
    ctx.quadraticCurveTo(fire.x - 13, fire.y - h * 0.45, fire.x + flick * 0.6, fire.y - h * 0.68);
    ctx.quadraticCurveTo(fire.x + 13, fire.y - h * 0.45, fire.x + 11, fire.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(fire.x + flick * 0.4, fire.y - h * 0.22, 7, 12 + flick * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Embers rising.
    for (let i = 0; i < 5; i += 1) {
      const p = ((time * 0.7 + i / 5) % 1);
      ctx.fillStyle = PALETTE.ember;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(fire.x + Math.sin(i * 7 + time * 2) * 10, fire.y - 10 - p * 60, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(ctx, player, time) {
    const bob = Math.sin(time * 6) * 1.5;
    ctx.save();
    ctx.translate(player.x, player.y + bob * 0.3);
    // The axe swing: a bright arc ahead of the warden.
    if (player.swing > 0) {
      const p = 1 - player.swing / 0.45;
      const a0 = player.swingAngle - 1.1 + p * 2.2;
      ctx.strokeStyle = 'rgba(232, 196, 106, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 52, a0 - 0.3, a0 + 0.3);
      ctx.stroke();
    }
    // Cloak and hood.
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(14, -8, 12, 12);
    ctx.lineTo(-12, 12);
    ctx.quadraticCurveTo(-14, -8, 0, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c4266';
    ctx.beginPath();
    ctx.arc(0, -12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c9a0';
    ctx.beginPath();
    ctx.arc(Math.cos(player.angle) * 3, -12 + Math.sin(player.angle) * 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // The lantern, always in hand, its small warm glow.
    ctx.fillStyle = '#2b2b33';
    ctx.fillRect(10, 2, 6, 9);
    ctx.fillStyle = PALETTE.fireCore;
    ctx.fillRect(11.5, 4, 3, 5);
    // The torch, when it burns.
    if (player.torchTime > 0) {
      ctx.strokeStyle = '#5a3d24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-18, -8);
      ctx.stroke();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.arc(-18, -12, 5 + Math.sin(time * 13) * 1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Blink while invulnerable after a bite.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawWolf(ctx, w, time) {
    const bob = Math.sin(time * 8 + w.x) * 1.5;
    ctx.save();
    ctx.translate(w.x, w.y + bob * 0.4);
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.ellipse(-14, 2, 9, 4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(17, -5, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -12);
    ctx.lineTo(14, -21);
    ctx.lineTo(18, -12);
    ctx.closePath();
    ctx.moveTo(18, -13);
    ctx.lineTo(22, -21);
    ctx.lineTo(24, -12);
    ctx.closePath();
    ctx.fill();
    // Eyes: two amber dots with a soft glow, the thing you see first in the dark.
    ctx.fillStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(19, -7, 7, 0, Math.PI * 2);
    ctx.arc(23, -4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(19, -7, 3.5, 0, Math.PI * 2);
    ctx.arc(23, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The wolves' eyes shine through the night: redrawn after the dark overlay. */
  function drawWolfEyes(state) {
    for (const w of state.wolves) {
      if (!w.active) continue;
      context.fillStyle = 'rgba(255, 179, 71, 0.4)';
      context.beginPath();
      context.arc(w.x + 19, w.y - 7, 8, 0, Math.PI * 2);
      context.arc(w.x + 23, w.y - 4, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wolfEye;
      context.beginPath();
      context.arc(w.x + 19, w.y - 7, 3.5, 0, Math.PI * 2);
      context.arc(w.x + 23, w.y - 4, 3.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function darknessAt(clock) {
    const t = clock.t;
    if (t < 30) return 0;
    if (t < DAY_PART) return ((t - 30) / 6) * 0.55;
    if (t < 66) return 0.78;
    return 0.78 * (1 - (t - 66) / 6);
  }

  function drawNight(state, time) {
    const alpha = darknessAt(state.clock);
    if (alpha <= 0.01) return;
    darkCtx.setTransform(1, 0, 0, 1, 0, 0);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.fillStyle = `rgba(7, 10, 28, ${alpha})`;
    darkCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      if (r <= 0) return;
      const g = darkCtx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(x, y, r, 0, Math.PI * 2);
      darkCtx.fill();
    };
    const fireR = state.fire.lit ? (150 + (state.fire.level - 1) * 60) * (0.35 + 0.65 * (state.fire.fuel / 100)) : 0;
    hole(state.fire.x, state.fire.y, fireR);
    if (state.player.torchTime > 0) hole(state.player.x, state.player.y, 120);
    hole(state.player.x, state.player.y, 62);
    context.drawImage(dark, 0, 0);
  }

  function bar(x, y, w, h, frac, color, bg) {
    context.fillStyle = bg;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  function drawHud(state) {
    const { clock, stats, inventory, fire, player } = state;
    const night = clock.t >= DAY_PART;
    context.textBaseline = 'top';
    // Top-left: the day and the objective.
    text(night ? nightLabel(clock.day) : dayLabel(clock.day), 24, 16, 26, PALETTE.text, 'left');
    text(night ? '🌙 night — the wolves are out' : '☀️ day — gather while it lasts', 24, 46, 16, PALETTE.muted, 'left');
    text(`Survive 5 nights — night ${Math.min(clock.day, NIGHTS_TO_WIN)} of ${NIGHTS_TO_WIN}`, 24, 68, 16, PALETTE.muted, 'left');
    // The day's progress: a thin clock bar under the day label.
    bar(24, 92, 180, 6, clock.t / DAY_LENGTH, night ? PALETTE.wolfEye : PALETTE.dawn, '#2a3040');
    // Top-centre: the fire's fuel, the number the whole game turns on.
    const fuelX = FIELD.width / 2 - 110;
    text('🔥 FIRE', fuelX, 14, 20, fire.lit ? PALETTE.fuel : PALETTE.danger, 'left');
    bar(fuelX, 38, 220, 14, fire.fuel / 100, fire.fuel > 30 ? PALETTE.fuel : PALETTE.danger, '#2a3040');
    text(`Lv ${fire.level}${fire.lit ? '' : ' — OUT! Press F with 3 wood'}`, fuelX, 56, 15, PALETTE.muted, 'left');
    // Top-right: health, hunger, score.
    const rx = FIELD.width - 244;
    text('❤ ' + healthLabel(Math.round(stats.health)), rx, 16, 22, stats.health > 30 ? PALETTE.text : PALETTE.danger, 'left');
    bar(rx, 42, 220, 12, stats.health / 100, PALETTE.health, '#2a3040');
    text('🍖 ' + hungerLabel(Math.round(stats.hunger)), rx, 60, 22, stats.hunger > 25 ? PALETTE.text : PALETTE.warn, 'left');
    bar(rx, 86, 220, 12, stats.hunger / 100, PALETTE.hunger, '#2a3040');
    text(scoreLabel(stats.score), rx, 106, 16, PALETTE.muted, 'left');
    // Bottom-left: the inventory.
    const slots = [
      ['🪵', inventory.wood, 'wood'],
      ['🪨', inventory.stone, 'stone'],
      ['🫐', inventory.berry, 'berry'],
      ['🍄', inventory.mushroom, 'mushroom'],
      ['🥩', inventory.meat, 'meat'],
      ['🍲', inventory.meal, 'meal'],
    ];
    let ix = 24;
    for (const [icon, count, name] of slots) {
      context.fillStyle = 'rgba(26, 31, 43, 0.85)';
      context.fillRect(ix, FIELD.height - 52, 62, 40);
      context.fillStyle = PALETTE.panelEdge;
      context.fillRect(ix, FIELD.height - 52, 62, 2);
      text(icon, ix + 8, FIELD.height - 46, 18, PALETTE.text, 'left');
      text(String(count), ix + 34, FIELD.height - 46, 18, count > 0 ? PALETTE.text : PALETTE.muted, 'left');
      ix += 68;
    }
    // Bottom-centre: the tools.
    const tools = [
      ['1', '🪓 Axe', player.tool === 'axe'],
      ['2', '🔥 Torch' + (player.torchTime > 0 ? ` ${Math.ceil(player.torchTime)}s` : ''), player.tool === 'torch'],
      ['3', '🪤 Snare', player.tool === 'snare'],
    ];
    let tx = FIELD.width / 2 - 150;
    for (const [key, label, selected] of tools) {
      context.fillStyle = selected ? 'rgba(232, 196, 106, 0.25)' : 'rgba(26, 31, 43, 0.85)';
      context.fillRect(tx, FIELD.height - 52, 96, 40);
      context.fillStyle = selected ? PALETTE.player : PALETTE.panelEdge;
      context.fillRect(tx, FIELD.height - 52, 96, 2);
      text(`${key} ${label}`, tx + 8, FIELD.height - 42, 15, selected ? PALETTE.text : PALETTE.muted, 'left');
      tx += 102;
    }
    // Bottom-right: what the keys do here, now.
    const nearFire = Math.hypot(player.x - fire.x, player.y - fire.y) < 130;
    const prompt = nearFire
      ? 'F feed fire · C cook · U stoke fire'
      : 'E gather · Q eat · Click use tool';
    text(prompt, FIELD.width - 24, FIELD.height - 40, 16, PALETTE.muted, 'right');
    text('WASD move · P pause', FIELD.width - 24, FIELD.height - 62, 14, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(26, 31, 43, 0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.fillStyle = PALETTE.player;
    context.fillRect(x, y, PANEL.width, 3);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.player, 'center');
  }

  const TITLE_LINES = [
    'Tend the fire. Survive the Emberwood.',
    'Gather wood by day. Cook by the fire. The shade wolves',
    'circle the light at night — and the fire always burns down.',
    'Move WASD · aim with the mouse · click to chop or strike',
    'E gather · F feed the fire · C cook · U stoke it · Q eat',
    '1 axe · 2 torch · 3 snare — survive 5 nights to be rescued.',
    '',
  ];

  /** Paint one frame: the field, the night, then the HUD or a panel for the screen. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(terrain, 0, 0);
    // The world's things, in depth order: low things first.
    const drawables = [];
    for (const s of state.sticks) if (s.active) drawables.push({ y: s.y, f: () => drawStick(context, s) });
    for (const s of state.snares) drawables.push({ y: s.y, f: () => drawSnare(context, s) });
    for (const b of state.bushes) if (b.active) drawables.push({ y: b.y, f: () => drawBush(context, b) });
    for (const m of state.mushrooms) if (m.active) drawables.push({ y: m.y, f: () => drawMushroom(context, m) });
    for (const r of state.rocks) if (r.active) drawables.push({ y: r.y, f: () => drawRock(context, r) });
    for (const t of state.trees) if (t.active) drawables.push({ y: t.y, f: () => drawPine(context, t, time) });
    drawables.push({ y: state.player.y, f: () => drawPlayer(context, state.player, time) });
    for (const w of state.wolves) if (w.active) drawables.push({ y: w.y, f: () => drawWolf(context, w, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.f();
    drawFire(context, state.fire, time);
    // Particles and floating text.
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 17, f.color, 'center');
    }
    context.globalAlpha = 1;
    drawNight(state, time);
    drawWolfEyes(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = bestLabel(best);
      drawPanel('LAST LIGHT', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The fire waits. The wolves wait too.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('THE EMBERWOOD KEEPS YOU', [
        `You survived ${state.clock.day - 1} night${state.clock.day - 1 === 1 ? '' : 's'} — score ${state.stats.score}.`,
        'The fire went out, or the wolves found you first.',
        '',
        bestLabel(best),
      ], 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      drawPanel('RESCUED — DAWN OF DAY 6', [
        'Five nights tended, five dawns earned.',
        `The patrol sees your signal fire — score ${state.stats.score}.`,
        '',
        bestLabel(best),
      ], 'Press Space or click to play again');
    }
  }

  /** Convert a world point to canvas pixels (for the mouse aim). */
  function worldToScreen(x, y) {
    return { x: view.x + x * view.scale, y: view.y + y * view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, worldToScreen };
}
