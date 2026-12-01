# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/yusfiyan/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/yusfiyan/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**LAST LIGHT — Tend the fire. Survive the Emberwood.** A lone warden is stranded
in a dark pinewood after the caravan burned. One verb runs the whole game: **tend**.
The campfire is warmth, light, kitchen and wall — and it always burns down. Gather
wood by day, cook by the fire, and hold the light through five nights while shade
wolves circle its edge. At dawn of day 6, the patrol sees your signal fire.

## The game

- **Day/night:** a 72-second day (36 s light, 36 s dark). Night brings cold and wolves.
- **Tend the fire:** feed it wood (F), stoke it bigger (U, 5 wood), relight it when it
  dies (3 wood). Its light is the only safe ground; a dim fire lets the wolves in.
- **Gather:** chop pines for wood, mine rocks for stone, pick berries and mushrooms,
  gather loose sticks. Everything regrows a little each dawn.
- **Craft:** torch (2 wood, 60 s of portable light that keeps wolves at bay), snare
  (3 wood, catches a rabbit for meat), cooked meals at the fire (a meal restores 40 hunger).
- **Survive:** health, hunger and cold. Eat (Q) before hunger empties; stand by the fire
  to warm up and heal. Wolves bite for 12 — two axe hits send one off with meat.
- **Win:** reach dawn of day 6. **Lose:** health reaches zero.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Play with keyboard and mouse: WASD/arrows move, mouse aims, click swings the axe,
E gathers, F feeds the fire, C cooks, U stokes it, Q eats, 1/2/3 pick a tool, P pauses.
No network request, no build step — the game is plain static files under `game/`,
all sounds synthesised with WebAudio.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yusfiyan&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
