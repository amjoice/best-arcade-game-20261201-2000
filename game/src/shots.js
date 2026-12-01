// Staged scenes for screenshots: ?shot=title|play|boss|over&seed=N builds a
// representative moment from the game's own simulation, so each capture is a
// real render of this code, never a mock-up.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function fakeInput(x, y, firing) {
  return {
    mouse: { x, y, down: firing, rightDown: false },
    moveVector: () => ({ x: 0, y: 0 }),
    firing: () => firing,
    takeAction: () => null,
  };
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'title') {
    s.bannerTimer = 0;
    s.enemies = [];
    return { screen: SCREEN_TITLE, best: 18450 };
  }
  if (name === 'play') {
    // A busy mid-wave-3 fight: every mite kind on screen, shots flying,
    // shards to harvest and a live graze combo.
    world.startWave(3);
    s.spawnQueue = 0;
    s.enemies = [];
    s.score = 12480;
    s.lives = 3;
    s.bombs = 2;
    s.shards = 14;
    s.kills = 31;
    s.grazes = 6;
    s.player.x = 520;
    s.player.y = 460;
    world.spawnEnemy('drifter', 300, 220);
    world.spawnEnemy('drifter', 760, 180);
    world.spawnEnemy('drifter', 980, 380);
    world.spawnEnemy('weaver', 860, 300);
    world.spawnEnemy('weaver', 240, 420);
    world.spawnEnemy('splitter', 700, 250);
    world.spawnEnemy('splitter', 380, 320);
    world.spawnEnemy('mite', 640, 380);
    world.spawnEnemy('mite', 600, 340);
    s.pickups.push(
      { kind: 'shard', x: 300, y: 520, vx: 0, vy: 0, t: 0, life: 9 },
      { kind: 'shard', x: 880, y: 520, vx: 0, vy: 0, t: 0, life: 9 },
      { kind: 'shard', x: 1020, y: 200, vx: 0, vy: 0, t: 0, life: 9 },
      { kind: 'shield', x: 180, y: 180, vx: 0, vy: 0, t: 0, life: 9 },
      { kind: 'rapid', x: 1050, y: 540, vx: 0, vy: 0, t: 0, life: 9 },
    );
    const input = fakeInput(760, 230, true);
    for (let i = 0; i < 45; i++) world.update(1 / 60, input);
    s.bannerTimer = 0;
    s.combo = 3.5;
    s.comboTimer = 2;
    s.score = Math.max(s.score, 12480);
    return { screen: SCREEN_PLAY, best: 18450 };
  }
  if (name === 'boss') {
    world.startWave(5);
    s.score = 31750;
    s.lives = 2;
    s.bombs = 1;
    s.shards = 29;
    s.kills = 64;
    s.combo = 2;
    s.comboTimer = 2;
    s.shield = 9;
    s.player.x = 640;
    s.player.y = 540;
    const input = fakeInput(640, 180, true);
    for (let i = 0; i < 160; i++) world.update(1 / 60, input);
    if (s.boss) {
      s.boss.x = 640;
      s.boss.y = 250;
      s.boss.hp = Math.round(s.boss.maxHp * 0.62);
    }
    s.bannerTimer = 0;
    s.score = Math.max(s.score, 31750);
    return { screen: SCREEN_PLAY, best: 31750 };
  }
  // over: a finished run with its final score on show.
  world.startWave(7);
  s.score = 42890;
  s.lives = 0;
  s.kills = 97;
  s.shards = 41;
  s.grazes = 18;
  s.over = true;
  s.player.alive = false;
  s.bannerTimer = 0;
  return { screen: SCREEN_OVER, best: 42890 };
}
