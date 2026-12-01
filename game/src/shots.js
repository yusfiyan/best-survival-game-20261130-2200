// The screenshot scenes behind ?shot=start|day|night|dawn. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot (walk to the
// nearest tree and chop it, gather the nearest berries, keep the fire fed, stand in its
// light when the wolves come), so the frame is what a short game really looks like and
// the same seed always gives the same frame. The dawn scene stages the final morning
// from a developed camp — the state a good run reaches — and steps it into day 6.
import { DAY_LENGTH, FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import {
  ACTION_COOK, ACTION_EAT, ACTION_FEED, ACTION_INTERACT, ACTION_TOOL_AXE,
  ACTION_TOOL_SNARE, ACTION_TOOL_TORCH, ACTION_UPGRADE, ACTION_USE,
} from './input.js';

const SAMPLE = 1 / 30;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function moveToward(state, x, y, stopAt) {
  const d = dist(state.player.x, state.player.y, x, y);
  if (d <= stopAt) return { x: 0, y: 0 };
  return { x: (x - state.player.x) / d, y: (y - state.player.y) / d };
}

function nearest(list, state, test) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (test && !test(item)) continue;
    const d = dist(state.player.x, state.player.y, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return { item: best, d: bestD };
}

function nearestWolf(state) {
  return nearest(state.wolves, state, (w) => w.active);
}

function aimAt(state, x, y) {
  return Math.atan2(y - state.player.y, x - state.player.x);
}

/** Step the world for `seconds` with the autopilot's input each step; stop early on win/over. */
function playFor(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot(world.state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
}

/** The day scene's pilot: chop one tree, gather berries, then wait by the fire. */
function dayPilot() {
  let phase = 'tree';
  return (state) => {
    const input = { move: { x: 0, y: 0 }, aim: state.player.angle, actions: 0 };
    if (state.over || state.won) return input;
    if (phase === 'tree') {
      if (state.inventory.wood >= 6) { phase = 'bush'; return input; }
      const { item: tree, d } = nearest(state.trees, state, (t) => t.active);
      if (!tree) { phase = 'bush'; return input; }
      input.move = moveToward(state, tree.x, tree.y, 62);
      if (d < 96) {
        input.aim = aimAt(state, tree.x, tree.y);
        input.actions |= ACTION_USE;
      }
      return input;
    }
    if (phase === 'bush') {
      if (state.inventory.berry >= 3) { phase = 'idle'; return input; }
      const { item: bush, d } = nearest(state.bushes, state, (b) => b.active && b.berries > 0);
      if (!bush) { phase = 'idle'; return input; }
      input.move = moveToward(state, bush.x, bush.y, 48);
      if (d < 70) input.actions |= ACTION_INTERACT;
      return input;
    }
    // Idle: stand by the fire and watch the meadow.
    input.move = moveToward(state, FIELD.width / 2 + 60, FIELD.height / 2 + 120, 20);
    return input;
  };
}

/** The night scene's pilot: stock wood, feed the fire, light a torch, set a snare, then hold the light. */
function nightPilot() {
  let phase = 'wood';
  return (state) => {
    const input = { move: { x: 0, y: 0 }, aim: state.player.angle, actions: 0 };
    if (state.over || state.won) return input;
    const { wolf, d: wolfD } = nearestWolf(state);
    // A wolf too close gets the axe, whatever the phase.
    if (wolf && wolfD < 110) {
      input.aim = aimAt(state, wolf.x, wolf.y);
      input.actions |= ACTION_TOOL_AXE | ACTION_USE;
      if (wolfD < 70) input.move = moveToward(state, wolf.x, wolf.y, 50);
      return input;
    }
    if (state.stats.hunger < 45 && (state.inventory.meal > 0 || state.inventory.berry > 0 || state.inventory.meat > 0)) {
      input.actions |= ACTION_EAT;
    }
    if (phase === 'wood') {
      if (state.inventory.wood >= 12) { phase = 'feed'; return input; }
      const { item: tree, d } = nearest(state.trees, state, (t) => t.active);
      if (!tree) { phase = 'feed'; return input; }
      input.move = moveToward(state, tree.x, tree.y, 62);
      if (d < 96) {
        input.aim = aimAt(state, tree.x, tree.y);
        input.actions |= ACTION_USE;
      }
      return input;
    }
    if (phase === 'feed') {
      const dFire = dist(state.player.x, state.player.y, state.fire.x, state.fire.y);
      input.move = moveToward(state, state.fire.x, state.fire.y, 80);
      if (dFire < 130 && state.fire.fuel < 90 && state.inventory.wood > 4) input.actions |= ACTION_FEED;
      if (state.fire.fuel >= 85 || state.inventory.wood <= 4) phase = 'torch';
      return input;
    }
    if (phase === 'torch') {
      if (state.player.torchTime > 0) { phase = 'snare'; return input; }
      input.actions |= ACTION_TOOL_TORCH;
      phase = 'snare';
      return input;
    }
    if (phase === 'snare') {
      if (state.snares.length > 0) { phase = 'hold'; return input; }
      input.actions |= ACTION_TOOL_SNARE | ACTION_USE;
      phase = 'hold';
      return input;
    }
    // Hold: stand in the firelight, feed the fire when it sags, cook when there is food.
    const dFire = dist(state.player.x, state.player.y, state.fire.x, state.fire.y);
    input.move = moveToward(state, state.fire.x + 50, state.fire.y + 80, 16);
    if (dFire < 130) {
      if (state.fire.fuel < 60 && state.inventory.wood > 0) input.actions |= ACTION_FEED;
      else if (state.inventory.meat > 0 || state.inventory.berry > 0) input.actions |= ACTION_COOK;
      else if (state.fire.level < 3 && state.inventory.wood >= 5) input.actions |= ACTION_UPGRADE;
    }
    return input;
  };
}

/**
 * Set `world` to the named scene (start, day, night or dawn; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    playFor(world, 24, dayPilot());
    return { screen: SCREEN_PLAY, best: world.state.stats.score };
  }
  if (name === 'night') {
    playFor(world, 58, nightPilot());
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.stats.score };
  }
  if (name === 'dawn') {
    world.bless();
    playFor(world, 4, () => ({ move: { x: 0, y: 0 }, aim: 0, actions: 0 }));
    if (world.state.won) return { screen: SCREEN_WIN, best: world.state.stats.score };
    return { screen: SCREEN_PLAY, best: world.state.stats.score };
  }
  // start: the title over a quiet dawn meadow.
  for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { move: { x: 0, y: 0 }, aim: 0, actions: 0 }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
