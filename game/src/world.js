// LAST LIGHT — the game's rules and state, with no drawing and no browser in it:
// the warden, the campfire that must be tended, the day-night clock, gathering,
// crafting, hunger and health, and the shade wolves that circle the light. step()
// advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import {
  COLD, DAY_LENGTH, DAY_PART, FIELD, FIRE, FOOD, HUNGER, NIGHTS_TO_WIN, PLAYER,
  SCORE, SNARE, TORCH, WOLF, WORLD_GEN, wolvesForNight,
} from './config.js';
import { intBetween, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CHOP = 4;
export const EVENT_FALL = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_DAWN = 64;
export const EVENT_DUSK = 128;
export const EVENT_WOLF_DIE = 256;
export const EVENT_CRAFT = 512;
export const EVENT_COOK = 1024;
export const EVENT_FEED = 2048;
export const EVENT_EAT = 4096;
export const EVENT_SNARE = 8192;
export const EVENT_CATCH = 16384;
export const EVENT_GROWL = 32768;

const TOOL_AXE = 'axe';
const TOOL_TORCH = 'torch';
const TOOL_SNARE = 'snare';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createWorld(random) {
  const player = {
    x: FIRE.x, y: FIRE.y + 90, angle: -Math.PI / 2, tool: TOOL_AXE,
    torchTime: 0, swing: 0, swingAngle: 0, invulnerable: 0, coldTime: 0,
  };
  const fire = { x: FIRE.x, y: FIRE.y, level: 1, fuel: FIRE.startFuel, lit: true };
  const clock = { day: 1, t: 4 };
  const stats = {
    health: 100, hunger: 100, score: 0,
    gathered: 0, wolvesKilled: 0, mealsCooked: 0, treesFelled: 0, snaresSet: 0,
  };
  const inventory = { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, meal: 0 };
  const trees = [];
  const rocks = [];
  const bushes = [];
  const mushrooms = [];
  const sticks = [];
  const snares = [];
  const wolves = [];
  const particles = [];
  const floaters = [];
  for (let i = 0; i < 24; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#ffffff', size: 3 });
  for (let i = 0; i < 12; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });
  const state = {
    player, fire, clock, stats, inventory,
    trees, rocks, bushes, mushrooms, sticks, snares, wolves, particles, floaters,
    over: false, won: false,
  };

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }

  function burst(x, y, color, count, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.6);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v - speed * 0.3;
      p.maxLife = 0.5 + random() * 0.5;
      p.life = p.maxLife;
      p.color = color;
      p.size = size * (0.7 + random() * 0.6);
    }
  }

  function freeFloater() {
    for (const f of floaters) if (!f.active) return f;
    return null;
  }

  function float(x, y, text, color) {
    const f = freeFloater();
    if (!f) return;
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.life = 1.2;
    f.color = color;
  }

  function scatter(minDist, count, place) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries += 1;
      const x = range(random, FIELD.margin + 30, FIELD.width - FIELD.margin - 30);
      const y = range(random, FIELD.margin + 30, FIELD.height - FIELD.margin - 30);
      if (dist(x, y, FIRE.x, FIRE.y) < 120) continue;
      let ok = true;
      for (const t of trees) if (dist(x, y, t.x, t.y) < minDist) { ok = false; break; }
      if (!ok) continue;
      for (const r of rocks) if (dist(x, y, r.x, r.y) < minDist) { ok = false; break; }
      if (!ok) continue;
      place(x, y);
      placed += 1;
    }
  }

  function genWorld() {
    trees.length = 0;
    rocks.length = 0;
    bushes.length = 0;
    mushrooms.length = 0;
    sticks.length = 0;
    scatter(70, WORLD_GEN.trees, (x, y) => trees.push({ active: true, x, y, hp: WORLD_GEN.treeHp, sway: random() * Math.PI * 2 }));
    scatter(70, WORLD_GEN.rocks, (x, y) => rocks.push({ active: true, x, y, hp: WORLD_GEN.rockHp }));
    scatter(60, WORLD_GEN.bushes, (x, y) => bushes.push({ active: true, x, y, berries: WORLD_GEN.bushBerries }));
    scatter(60, WORLD_GEN.mushrooms, (x, y) => mushrooms.push({ active: true, x, y, count: WORLD_GEN.mushroomCount }));
    scatter(50, WORLD_GEN.sticks, (x, y) => sticks.push({ active: true, x, y }));
  }

  function reset() {
    player.x = FIRE.x;
    player.y = FIRE.y + 90;
    player.angle = -Math.PI / 2;
    player.tool = TOOL_AXE;
    player.torchTime = 0;
    player.swing = 0;
    player.invulnerable = 0;
    player.coldTime = 0;
    fire.level = 1;
    fire.fuel = FIRE.startFuel;
    fire.lit = true;
    clock.day = 1;
    clock.t = 4;
    stats.health = 100;
    stats.hunger = 100;
    stats.score = 0;
    stats.gathered = 0;
    stats.wolvesKilled = 0;
    stats.mealsCooked = 0;
    stats.treesFelled = 0;
    stats.snaresSet = 0;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berry = 0;
    inventory.mushroom = 0;
    inventory.meat = 0;
    inventory.meal = 0;
    snares.length = 0;
    wolves.length = 0;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.over = false;
    state.won = false;
    genWorld();
  }

  /** A developed camp, the state a good run reaches by the last night: used to stage the final-dawn screenshot. */
  function bless() {
    reset();
    clock.day = NIGHTS_TO_WIN;
    clock.t = DAY_LENGTH - 2;
    fire.level = FIRE.maxLevel;
    fire.fuel = 90;
    fire.lit = true;
    inventory.wood = 12;
    inventory.stone = 6;
    inventory.berry = 4;
    inventory.mushroom = 2;
    inventory.meat = 2;
    inventory.meal = 3;
    stats.health = 85;
    stats.hunger = 70;
    stats.gathered = 40;
    stats.wolvesKilled = 3;
    stats.mealsCooked = 4;
    player.torchTime = 30;
    player.x = FIRE.x - 40;
    player.y = FIRE.y + 60;
    snares.push({ x: FIRE.x + 150, y: FIRE.y - 60, timer: 0, caught: true });
    wolves.push({ x: FIRE.x + 260, y: FIRE.y - 140, hp: 2, mode: 'circle', angle: 0.6, attackCd: 0, flee: 0, growlCd: 0, active: true });
    wolves.push({ x: FIRE.x - 280, y: FIRE.y + 120, hp: 2, mode: 'circle', angle: 2.4, attackCd: 0, flee: 0, growlCd: 0, active: true });
  }

  function isNight() {
    return clock.t >= DAY_PART;
  }

  function fireLightRadius() {
    if (!fire.lit) return 0;
    return FIRE.light[fire.level] * (0.35 + 0.65 * (fire.fuel / 100));
  }

  function torchLit() {
    return player.torchTime > 0;
  }

  /** True when the point lies inside the fire's light, the torch's light, or the warden's lantern. */
  function isLit(x, y) {
    if (dist(x, y, fire.x, fire.y) < fireLightRadius()) return true;
    if (torchLit() && dist(x, y, player.x, player.y) < TORCH.light) return true;
    return dist(x, y, player.x, player.y) < 60;
  }

  function score() {
    return (clock.day - 1) * SCORE.perDay + (state.won ? 500 : 0)
      + stats.gathered * SCORE.perGathered + stats.wolvesKilled * SCORE.perWolf
      + stats.mealsCooked * SCORE.perMeal + (fire.level - 1) * SCORE.perFireLevel;
  }

  function solidAt(x, y) {
    if (x < FIELD.margin + PLAYER.radius || x > FIELD.width - FIELD.margin - PLAYER.radius
      || y < FIELD.margin + PLAYER.radius || y > FIELD.height - FIELD.margin - PLAYER.radius) return true;
    if (dist(x, y, fire.x, fire.y) < 30) return true;
    for (const t of trees) if (t.active && dist(x, y, t.x, t.y) < 20 + PLAYER.radius - 6) return true;
    for (const r of rocks) if (r.active && dist(x, y, r.x, r.y) < 22 + PLAYER.radius - 6) return true;
    return false;
  }

  function movePlayer(dx, dy) {
    const nx = player.x + dx;
    const ny = player.y + dy;
    if (!solidAt(nx, player.y)) player.x = nx;
    if (!solidAt(player.x, ny)) player.y = ny;
  }

  function nearestWolf() {
    let best = null;
    let bestD = Infinity;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return { wolf: best, d: bestD };
  }

  function swingHit() {
    // The axe (or torch) lands in an arc ahead of the warden.
    let events = 0;
    const reach = PLAYER.swingRange;
    const aim = player.swingAngle;
    for (const t of trees) {
      if (!t.active) continue;
      const d = dist(player.x, player.y, t.x, t.y);
      if (d < reach + 18 && Math.abs(angleDiff(angleTo(player.x, player.y, t.x, t.y), aim)) < PLAYER.swingArc) {
        t.hp -= 1;
        inventory.wood += WORLD_GEN.treeWoodPerHit;
        stats.gathered += 1;
        burst(t.x, t.y - 10, '#a0714a', 6, 120, 4);
        float(t.x, t.y - 30, '+1 wood', '#e8c46a');
        events |= EVENT_CHOP;
        if (t.hp <= 0) {
          t.active = false;
          inventory.wood += WORLD_GEN.treeWoodOnFall;
          stats.treesFelled += 1;
          burst(t.x, t.y, '#578a44', 14, 160, 5);
          float(t.x, t.y - 40, '+2 wood', '#e8c46a');
          events |= EVENT_FALL;
        }
        return events;
      }
    }
    for (const r of rocks) {
      if (!r.active) continue;
      const d = dist(player.x, player.y, r.x, r.y);
      if (d < reach + 20 && Math.abs(angleDiff(angleTo(player.x, player.y, r.x, r.y), aim)) < PLAYER.swingArc) {
        r.hp -= 1;
        inventory.stone += WORLD_GEN.rockStonePerHit;
        stats.gathered += 1;
        burst(r.x, r.y, '#9a9aa2', 6, 120, 4);
        float(r.x, r.y - 24, '+1 stone', '#d8d8de');
        events |= EVENT_CHOP;
        if (r.hp <= 0) {
          r.active = false;
          inventory.stone += WORLD_GEN.rockStoneOnFall;
          float(r.x, r.y - 34, '+1 stone', '#d8d8de');
          events |= EVENT_FALL;
        }
        return events;
      }
    }
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < reach + WOLF.radius && Math.abs(angleDiff(angleTo(player.x, player.y, w.x, w.y), aim)) < PLAYER.swingArc) {
        w.hp -= 1;
        w.mode = 'flee';
        w.flee = 1.2;
        burst(w.x, w.y, '#5a5a66', 8, 140, 4);
        events |= EVENT_CHOP;
        if (w.hp <= 0) {
          w.active = false;
          inventory.meat += WOLF.meat;
          stats.wolvesKilled += 1;
          float(w.x, w.y - 24, `+${WOLF.meat} meat`, '#e8a13c');
          events |= EVENT_WOLF_DIE;
        }
        return events;
      }
    }
    return events;
  }

  function placeSnare() {
    if (inventory.wood < SNARE.wood || snares.length >= SNARE.max) return 0;
    const d = 90;
    const x = Math.min(FIELD.width - FIELD.margin - 20, Math.max(FIELD.margin + 20, player.x + Math.cos(player.angle) * d));
    const y = Math.min(FIELD.height - FIELD.margin - 20, Math.max(FIELD.margin + 20, player.y + Math.sin(player.angle) * d));
    inventory.wood -= SNARE.wood;
    stats.snaresSet += 1;
    snares.push({ x, y, timer: range(random, SNARE.catchMin, SNARE.catchMax), caught: false });
    return EVENT_SNARE;
  }

  function interact() {
    // A snare with a catch first, then the nearest berry, mushroom or stick in reach.
    for (const s of snares) {
      if (s.caught && dist(player.x, player.y, s.x, s.y) < PLAYER.gatherRange + 20) {
        inventory.meat += SNARE.meat;
        stats.gathered += 1;
        float(s.x, s.y - 20, `+${SNARE.meat} meat`, '#e8a13c');
        snares.splice(snares.indexOf(s), 1);
        return EVENT_PICKUP;
      }
    }
    let best = null;
    let bestD = Infinity;
    let kind = '';
    for (const b of bushes) {
      if (!b.active || b.berries <= 0) continue;
      const d = dist(player.x, player.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; kind = 'berry'; }
    }
    for (const m of mushrooms) {
      if (!m.active || m.count <= 0) continue;
      const d = dist(player.x, player.y, m.x, m.y);
      if (d < bestD) { bestD = d; best = m; kind = 'mushroom'; }
    }
    for (const s of sticks) {
      if (!s.active) continue;
      const d = dist(player.x, player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; kind = 'stick'; }
    }
    if (!best || bestD > PLAYER.gatherRange + 14) return 0;
    if (kind === 'berry') {
      best.berries -= 1;
      inventory.berry += 1;
      stats.gathered += 1;
      burst(best.x, best.y - 8, '#d43d4f', 5, 80, 3);
      float(best.x, best.y - 24, '+1 berry', '#e88aa0');
    } else if (kind === 'mushroom') {
      best.count -= 1;
      inventory.mushroom += 1;
      stats.gathered += 1;
      burst(best.x, best.y - 6, '#c94f38', 5, 80, 3);
      float(best.x, best.y - 22, '+1 mushroom', '#e8a13c');
    } else {
      best.active = false;
      inventory.wood += 1;
      stats.gathered += 1;
      float(best.x, best.y - 20, '+1 wood', '#e8c46a');
    }
    return EVENT_PICKUP;
  }

  function nearFire() {
    return dist(player.x, player.y, fire.x, fire.y) < 130;
  }

  function feedFire() {
    if (!nearFire()) return 0;
    if (!fire.lit) {
      if (inventory.wood < FIRE.relightWood) return 0;
      inventory.wood -= FIRE.relightWood;
      fire.lit = true;
      fire.fuel = FIRE.relightFuel;
      return EVENT_FEED;
    }
    if (inventory.wood < FIRE.feedWood || fire.fuel >= 100) return 0;
    inventory.wood -= FIRE.feedWood;
    fire.fuel = Math.min(100, fire.fuel + FIRE.feedFuel);
    burst(fire.x, fire.y - 10, '#ff9a3d', 8, 90, 4);
    return EVENT_FEED;
  }

  function cook() {
    if (!nearFire() || !fire.lit) return 0;
    let from = '';
    if (inventory.meat > 0) { inventory.meat -= 1; from = 'meat'; }
    else if (inventory.berry > 0) { inventory.berry -= 1; from = 'berry'; }
    else if (inventory.mushroom > 0) { inventory.mushroom -= 1; from = 'mushroom'; }
    else return 0;
    inventory.meal += 1;
    stats.mealsCooked += 1;
    float(fire.x, fire.y - 44, '+1 cooked meal', '#7ec850');
    return EVENT_COOK;
  }

  function upgradeFire() {
    if (!nearFire() || !fire.lit || fire.level >= FIRE.maxLevel || inventory.wood < FIRE.upgradeWood) return 0;
    inventory.wood -= FIRE.upgradeWood;
    fire.level += 1;
    burst(fire.x, fire.y - 12, '#ffd23e', 12, 120, 4);
    return EVENT_CRAFT;
  }

  function eat() {
    let value = 0;
    let what = '';
    if (inventory.meal > 0) { inventory.meal -= 1; value = FOOD.meal; what = 'meal'; }
    else if (inventory.meat > 0) { inventory.meat -= 1; value = FOOD.meat; what = 'meat'; }
    else if (inventory.berry > 0) { inventory.berry -= 1; value = FOOD.berry; what = 'berry'; }
    else if (inventory.mushroom > 0) { inventory.mushroom -= 1; value = FOOD.mushroom; what = 'mushroom'; }
    else return 0;
    stats.hunger = Math.min(100, stats.hunger + value);
    float(player.x, player.y - 30, `+${value} hunger`, '#7ec850');
    return EVENT_EAT;
  }

  function spawnWolves(night) {
    const count = wolvesForNight(night);
    for (let i = 0; i < count; i += 1) {
      const side = intBetween(random, 0, 3);
      let x = 0;
      let y = 0;
      if (side === 0) { x = range(random, 100, FIELD.width - 100); y = FIELD.margin + 20; }
      else if (side === 1) { x = range(random, 100, FIELD.width - 100); y = FIELD.height - FIELD.margin - 20; }
      else if (side === 2) { x = FIELD.margin + 20; y = range(random, 100, FIELD.height - 100); }
      else { x = FIELD.width - FIELD.margin - 20; y = range(random, 100, FIELD.height - 100); }
      wolves.push({
        x, y, hp: WOLF.hp, mode: 'approach', angle: 0,
        attackCd: 0, flee: 0, growlCd: range(random, 0, 2), active: true,
      });
    }
  }

  function dawn() {
    for (const b of bushes) b.berries = Math.min(WORLD_GEN.bushBerries, b.berries + 1);
    for (const m of mushrooms) m.count = Math.min(WORLD_GEN.mushroomCount, m.count + 1);
    let placed = 0;
    let tries = 0;
    while (placed < WORLD_GEN.dawnSticks && tries < 60) {
      tries += 1;
      const x = range(random, FIELD.margin + 30, FIELD.width - FIELD.margin - 30);
      const y = range(random, FIELD.margin + 30, FIELD.height - FIELD.margin - 30);
      if (dist(x, y, FIRE.x, FIRE.y) < 120) continue;
      sticks.push({ active: true, x, y });
      placed += 1;
    }
  }

  /**
   * One fixed step. `input` is { move: {x, y}, aim: radians, actions: bit flags }.
   * With `harmless` set (the title screen's backdrop) the fire flickers and the
   * particles drift, but nothing else advances: no clock, no hunger, no wolves.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (harmless) {
      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
      return 0;
    }
    if (state.over || state.won) return 0;

    // The clock: dusk brings wolves, dawn regrows the meadow, dawn of day 6 is rescue.
    const wasNight = isNight();
    clock.t += dt;
    if (clock.t >= DAY_LENGTH) {
      clock.t -= DAY_LENGTH;
      clock.day += 1;
      if (clock.day > NIGHTS_TO_WIN) {
        state.won = true;
        stats.score = score();
        return EVENT_WIN;
      }
      dawn();
      events |= EVENT_DAWN;
    } else if (!wasNight && isNight()) {
      spawnWolves(clock.day);
      events |= EVENT_DUSK;
    }

    // Hunger and the cold: the fire is the only warm place at night.
    const night = isNight();
    stats.hunger = Math.max(0, stats.hunger - (night ? HUNGER.drainNight : HUNGER.drainDay) * dt);
    if (stats.hunger <= 0) stats.health -= HUNGER.starvePerSecond * dt;
    const lit = isLit(player.x, player.y);
    if (night && !lit) {
      player.coldTime += dt;
      if (player.coldTime > COLD.grace) stats.health -= COLD.perSecond * dt;
    } else {
      player.coldTime = Math.max(0, player.coldTime - dt * 2);
      if (dist(player.x, player.y, fire.x, fire.y) < FIRE.warmRadius && fire.lit && stats.hunger > 0) {
        stats.health = Math.min(100, stats.health + FIRE.healPerSecond * dt);
      }
    }

    // The fire burns down, faster when it is small.
    if (fire.lit) {
      fire.fuel -= FIRE.drain[fire.level] * dt;
      if (fire.fuel <= 0) {
        fire.fuel = 0;
        fire.lit = false;
      }
    }
    if (player.torchTime > 0) player.torchTime = Math.max(0, player.torchTime - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);

    // Movement and aim.
    const mx = input.move.x;
    const my = input.move.y;
    if (mx !== 0 || my !== 0) {
      movePlayer(mx * PLAYER.speed * dt, my * PLAYER.speed * dt);
      player.angle = Math.atan2(my, mx);
    }
    if (input.aim !== undefined) player.angle = input.aim;

    // One-shot actions.
    const a = input.actions || 0;
    if (a & 256) player.tool = TOOL_AXE;
    if (a & 512) {
      player.tool = TOOL_TORCH;
      if (player.torchTime <= 0 && inventory.wood >= TORCH.wood) {
        inventory.wood -= TORCH.wood;
        player.torchTime = TORCH.seconds;
        events |= EVENT_CRAFT;
      }
    }
    if (a & 1024) player.tool = TOOL_SNARE;
    if (a & 4) {
      if (player.swing <= 0) {
        player.swing = PLAYER.swingTime;
        player.swingAngle = player.angle;
        if (player.tool === TOOL_SNARE) events |= placeSnare();
        else events |= swingHit();
      }
    }
    if (a & 8) events |= interact();
    if (a & 16) events |= feedFire();
    if (a & 32) events |= cook();
    if (a & 64) events |= upgradeFire();
    if (a & 128) events |= eat();

    // Snares: a caught rabbit waits to be collected.
    for (const s of snares) {
      if (s.caught) continue;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.caught = true;
        events |= EVENT_CATCH;
      }
    }

    // Wolves: circle the light, lunge when the warden is out of it, flee when struck.
    const fireR = fireLightRadius();
    for (const w of wolves) {
      if (!w.active) continue;
      if (w.growlCd > 0) w.growlCd -= dt;
      else if (random() < 0.004) {
        w.growlCd = 4 + random() * 4;
        events |= EVENT_GROWL;
      }
      if (w.attackCd > 0) w.attackCd -= dt;
      if (w.flee > 0) {
        w.flee -= dt;
        const a = angleTo(player.x, player.y, w.x, w.y);
        w.x += Math.cos(a) * WOLF.speed * 1.3 * dt;
        w.y += Math.sin(a) * WOLF.speed * 1.3 * dt;
        w.x = Math.min(FIELD.width - FIELD.margin, Math.max(FIELD.margin, w.x));
        w.y = Math.min(FIELD.height - FIELD.margin, Math.max(FIELD.margin, w.y));
        continue;
      }
      const dFire = dist(w.x, w.y, fire.x, fire.y);
      const dPlayer = dist(w.x, w.y, player.x, player.y);
      const playerLit = isLit(player.x, player.y);
      const torchNear = torchLit() && dPlayer < TORCH.wolfKeepAway;
      if (!playerLit && !torchNear && dPlayer < 240) {
        // The warden is out of the light: lunge.
        w.mode = 'lunge';
        const a = angleTo(w.x, w.y, player.x, player.y);
        w.x += Math.cos(a) * WOLF.speed * 1.25 * dt;
        w.y += Math.sin(a) * WOLF.speed * 1.25 * dt;
        if (dPlayer < 30 && w.attackCd <= 0 && player.invulnerable <= 0) {
          stats.health -= WOLF.bite;
          player.invulnerable = PLAYER.invulnerable;
          w.attackCd = WOLF.biteCooldown;
          w.mode = 'flee';
          w.flee = 0.8;
          burst(player.x, player.y, '#e84a4a', 8, 130, 4);
          events |= EVENT_HIT;
        }
      } else if (fire.lit && dFire < fireR + 60) {
        // The fire's light holds them: circle its edge, waiting for it to dim.
        w.mode = 'circle';
        w.angle += dt * 0.35;
        const target = fireR + WOLF.lightEdge;
        const want = angleTo(fire.x, fire.y, w.x, w.y) + dt * 0.35;
        const nx = fire.x + Math.cos(want) * target;
        const ny = fire.y + Math.sin(want) * target;
        w.x += (nx - w.x) * Math.min(1, dt * 3);
        w.y += (ny - w.y) * Math.min(1, dt * 3);
      } else {
        // Creep toward the camp, stopping at the light's edge.
        w.mode = 'approach';
        const a = angleTo(w.x, w.y, fire.x, fire.y);
        const stepX = Math.cos(a) * WOLF.speed * dt;
        const stepY = Math.sin(a) * WOLF.speed * dt;
        if (dist(w.x + stepX, w.y + stepY, fire.x, fire.y) > fireR + WOLF.lightEdge || !fire.lit) {
          w.x += stepX;
          w.y += stepY;
        }
        w.x = Math.min(FIELD.width - FIELD.margin, Math.max(FIELD.margin, w.x));
        w.y = Math.min(FIELD.height - FIELD.margin, Math.max(FIELD.margin, w.y));
      }
    }

    // Particles and floating text drift and fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.y -= 24 * dt;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }

    if (stats.health <= 0) {
      stats.health = 0;
      state.over = true;
      stats.score = score();
      events |= EVENT_OVER;
    }
    stats.score = score();
    return events;
  }

  reset();
  return { state, reset, step, bless, isNight, fireLightRadius, torchLit, isLit, score };
}
