// The whole game state and its rules: waves of void mites, prism shards to
// harvest, graze combos that pay for risk, and a boss every fifth wave.
// Pure simulation with fixed steps; rendering and sound live elsewhere.
import {
  BOSS_EVERY, BULLET_SPEED, COMBO_WINDOW, FIRE_RATE, GRAZE_DIST,
  PLAYER_R, PLAYER_SPEED, START_BOMBS, START_LIVES, VIEW_H, VIEW_W,
  WAVE_BANNER_TIME,
} from './config.js';

export const EVENT_HURT = 'hurt';
export const EVENT_OVER = 'over';
export const EVENT_WAVE = 'wave';

const ENEMY_STATS = {
  drifter: { r: 16, hp: 1, speed: 105, score: 100 },
  weaver: { r: 14, hp: 2, speed: 135, score: 150 },
  splitter: { r: 22, hp: 3, speed: 80, score: 200 },
  mite: { r: 9, hp: 1, speed: 190, score: 50 },
  sentinel: { r: 18, hp: 4, speed: 60, score: 300 },
  boss: { r: 52, hp: 60, speed: 45, score: 5000 },
};

export function createWorld(rand, audio) {
  const state = {
    score: 0, lives: START_LIVES, bombs: START_BOMBS, wave: 0,
    kills: 0, shards: 0, grazes: 0, combo: 1, comboTimer: 0,
    banner: '', bannerTimer: 0, shake: 0, flash: 0, time: 0,
    player: null, bullets: [], enemyBullets: [], enemies: [],
    pickups: [], particles: [], floaters: [], stars: [],
    spawnQueue: 0, spawnTimer: 0, waveActive: false, boss: null,
    shield: 0, rapid: 0, invuln: 0, fireCooldown: 0, over: false,
  };

  for (let i = 0; i < 90; i++) {
    state.stars.push({ x: rand.range(0, VIEW_W), y: rand.range(0, VIEW_H), s: rand.range(0.6, 2.2), tw: rand.range(0, 6.28) });
  }

  function resetPlayer() {
    state.player = { x: VIEW_W / 2, y: VIEW_H / 2 + 120, vx: 0, vy: 0, angle: -Math.PI / 2, alive: true };
    state.invuln = 1.2;
  }

  function reset() {
    state.score = 0;
    state.lives = START_LIVES;
    state.bombs = START_BOMBS;
    state.wave = 0;
    state.kills = 0;
    state.shards = 0;
    state.grazes = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.pickups = [];
    state.particles = [];
    state.floaters = [];
    state.shield = 0;
    state.rapid = 0;
    state.fireCooldown = 0;
    state.over = false;
    state.boss = null;
    resetPlayer();
    startWave(1);
  }

  function startWave(n) {
    state.wave = n;
    state.waveActive = true;
    state.banner = n % BOSS_EVERY === 0 ? 'WAVE ' + n + ' — THE MAW' : 'WAVE ' + n;
    state.bannerTimer = WAVE_BANNER_TIME;
    if (n % BOSS_EVERY === 0) {
      spawnEnemy('boss', VIEW_W / 2, 110);
      state.spawnQueue = 4 + n;
    } else {
      state.spawnQueue = 6 + n * 3;
    }
    state.spawnTimer = 0.4;
    if (audio) audio.wave();
    return EVENT_WAVE;
  }

  function spawnEnemy(kind, x, y) {
    const st = ENEMY_STATS[kind];
    const hpScale = kind === 'boss' ? 1 + state.wave * 0.12 : 1;
    const e = {
      kind, x, y, vx: 0, vy: 0, r: st.r,
      hp: Math.round(st.hp * hpScale), maxHp: Math.round(st.hp * hpScale),
      speed: st.speed * (1 + Math.min(0.6, state.wave * 0.03)),
      score: st.score, t: rand.range(0, 6.28), shootTimer: rand.range(1.2, 2.4),
      grazed: false, flash: 0,
    };
    state.enemies.push(e);
    if (kind === 'boss') state.boss = e;
    return e;
  }

  function spawnFromEdge() {
    const kinds = ['drifter'];
    if (state.wave >= 2) kinds.push('weaver');
    if (state.wave >= 3) kinds.push('splitter');
    if (state.wave >= 4) kinds.push('sentinel');
    const kind = rand.pick(kinds);
    const side = rand.int(0, 3);
    let x = 0;
    let y = 0;
    if (side === 0) { x = rand.range(40, VIEW_W - 40); y = -30; }
    else if (side === 1) { x = rand.range(40, VIEW_W - 40); y = VIEW_H + 30; }
    else if (side === 2) { x = -30; y = rand.range(40, VIEW_H - 40); }
    else { x = VIEW_W + 30; y = rand.range(40, VIEW_H - 40); }
    spawnEnemy(kind, x, y);
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = rand.range(0, Math.PI * 2);
      const v = rand.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: rand.range(0.3, 0.8), maxLife: 0.8, color, size: rand.range(2, 4.5),
      });
    }
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0.9 });
  }

  function addScore(base, x, y) {
    const gained = Math.round(base * state.combo);
    state.score += gained;
    addFloater(x, y, '+' + gained, state.combo > 1 ? '#ffe45d' : '#f2f6ff');
    state.comboTimer = COMBO_WINDOW;
  }

  function dropPickup(x, y) {
    const roll = rand.next();
    let kind = 'shard';
    if (roll < 0.08) kind = 'shield';
    else if (roll < 0.16) kind = 'rapid';
    else if (roll < 0.20) kind = 'bomb';
    else if (roll < 0.24 && state.lives < 5) kind = 'life';
    state.pickups.push({ kind, x, y, vx: rand.range(-30, 30), vy: rand.range(-30, 30), t: 0, life: 9 });
  }

  function killEnemy(e) {
    state.kills += 1;
    addScore(e.score, e.x, e.y);
    const big = e.kind === 'boss' || e.kind === 'splitter';
    burst(e.x, e.y, e.kind === 'boss' ? '#ff3b7a' : '#ffd6e7', big ? 42 : 14, big ? 340 : 220);
    if (audio) audio.explode(big);
    state.shake = Math.max(state.shake, big ? 14 : 4);
    if (e.kind === 'splitter') {
      for (let i = 0; i < 3; i++) spawnEnemy('mite', e.x + rand.range(-16, 16), e.y + rand.range(-16, 16));
    }
    if (e.kind === 'boss') {
      state.boss = null;
      state.bombs += 1;
      addFloater(e.x, e.y - 30, 'MAW DOWN  +1 BOMB', '#7dffb2');
      for (let i = 0; i < 5; i++) dropPickup(e.x + rand.range(-60, 60), e.y + rand.range(-40, 40));
    } else if (rand.next() < 0.55) {
      dropPickup(e.x, e.y);
    }
  }

  function hurtPlayer() {
    if (state.invuln > 0 || state.over) return null;
    if (state.shield > 0) {
      state.shield = 0;
      state.invuln = 1.4;
      burst(state.player.x, state.player.y, '#6bb8ff', 18, 260);
      addFloater(state.player.x, state.player.y - 26, 'SHIELD DOWN', '#6bb8ff');
      if (audio) audio.hit();
      return EVENT_HURT;
    }
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.flash = 0.35;
    state.shake = 16;
    burst(state.player.x, state.player.y, '#5df2ff', 30, 320);
    if (audio) audio.hurt();
    if (state.lives <= 0) {
      state.over = true;
      state.player.alive = false;
      if (audio) audio.over();
      return EVENT_OVER;
    }
    resetPlayer();
    return EVENT_HURT;
  }

  function useBomb() {
    if (state.bombs <= 0 || state.over) return false;
    state.bombs -= 1;
    state.flash = 0.5;
    state.shake = 22;
    if (audio) audio.bomb();
    for (const e of [...state.enemies]) {
      if (e.kind === 'boss') {
        e.hp -= 18;
        e.flash = 0.2;
        if (e.hp <= 0) killEnemy(e);
      } else {
        killEnemy(e);
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    state.enemyBullets = [];
    return true;
  }

  function update(dt, input) {
    if (state.over) return null;
    state.time += dt;
    let event = null;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.invuln > 0) state.invuln -= dt;
    if (state.shield > 0) state.shield -= dt;
    if (state.rapid > 0) state.rapid -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    const p = state.player;
    const mv = input.moveVector();
    p.vx = mv.x * PLAYER_SPEED;
    p.vy = mv.y * PLAYER_SPEED;
    p.x = Math.min(VIEW_W - PLAYER_R, Math.max(PLAYER_R, p.x + p.vx * dt));
    p.y = Math.min(VIEW_H - PLAYER_R, Math.max(PLAYER_R, p.y + p.vy * dt));
    p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);

    state.fireCooldown -= dt;
    if (input.firing() && state.fireCooldown <= 0) {
      state.fireCooldown = state.rapid > 0 ? FIRE_RATE * 0.55 : FIRE_RATE;
      const spread = state.rapid > 0 ? [-0.09, 0, 0.09] : [0];
      for (const off of spread) {
        const a = p.angle + off;
        state.bullets.push({
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED, life: 0.9,
        });
      }
      if (audio) audio.shoot();
    }

    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = Math.max(0.35, 1.1 - state.wave * 0.07);
        state.spawnQueue -= 1;
        spawnFromEdge();
      }
    } else if (state.enemies.length === 0 && state.waveActive) {
      state.waveActive = false;
      event = startWave(state.wave + 1);
    }

    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < VIEW_W + 20 && b.y > -20 && b.y < VIEW_H + 20);

    for (const e of state.enemies) {
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      if (e.kind === 'weaver') {
        const px = -uy * Math.sin(e.t * 4) * 0.9;
        const py = ux * Math.sin(e.t * 4) * 0.9;
        e.vx = (ux + px) * e.speed;
        e.vy = (uy + py) * e.speed;
      } else if (e.kind === 'sentinel') {
        const keep = dist > 300 ? 1 : dist < 220 ? -0.7 : 0;
        e.vx = ux * e.speed * keep + -uy * 30;
        e.vy = uy * e.speed * keep + ux * 30;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && dist < 560) {
          e.shootTimer = rand.range(1.6, 2.6);
          state.enemyBullets.push({ x: e.x, y: e.y, vx: ux * 240, vy: uy * 240, life: 3.5, r: 6 });
        }
      } else if (e.kind === 'boss') {
        e.vx = ux * e.speed;
        e.vy = uy * e.speed * 0.6 + Math.sin(e.t * 0.8) * 26;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 1.5;
          const base = Math.atan2(dy, dx);
          for (const off of [-0.28, -0.14, 0, 0.14, 0.28]) {
            state.enemyBullets.push({
              x: e.x, y: e.y + 20, vx: Math.cos(base + off) * 230,
              vy: Math.sin(base + off) * 230, life: 4, r: 7,
            });
          }
          if (rand.next() < 0.6) spawnEnemy('mite', e.x + rand.range(-50, 50), e.y + 40);
        }
      } else {
        e.vx = ux * e.speed;
        e.vy = uy * e.speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (!e.grazed && dist < GRAZE_DIST + e.r && dist > PLAYER_R + e.r) {
        e.grazed = true;
        state.grazes += 1;
        state.combo = Math.min(8, state.combo + 0.5);
        state.comboTimer = COMBO_WINDOW;
        addFloater(p.x, p.y - 24, 'GRAZE x' + state.combo.toFixed(1), '#5df2ff');
        if (audio) audio.graze();
      }
      if (dist < PLAYER_R + e.r - 3) {
        const hurt = hurtPlayer();
        if (hurt) event = hurt;
        if (e.kind !== 'boss') e.hp = 0;
      }
    }

    for (const b of state.bullets) {
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 4) {
          b.life = 0;
          e.hp -= 1;
          e.flash = 0.1;
          burst(b.x, b.y, '#ffffff', 3, 140);
          if (audio) audio.hit();
          if (e.hp <= 0) killEnemy(e);
          break;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => b.life > 0);
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    if (state.boss && state.boss.hp <= 0) state.boss = null;

    for (const b of state.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (Math.hypot(b.x - p.x, b.y - p.y) < PLAYER_R + b.r - 2) {
        b.life = 0;
        const hurt = hurtPlayer();
        if (hurt) event = hurt;
      }
    }
    state.enemyBullets = state.enemyBullets.filter((b) => b.life > 0 && b.x > -30 && b.x < VIEW_W + 30 && b.y > -30 && b.y < VIEW_H + 30);

    for (const pk of state.pickups) {
      pk.t += dt;
      pk.life -= dt;
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 150) {
        pk.vx += (dx / dist) * 900 * dt;
        pk.vy += (dy / dist) * 900 * dt;
      }
      pk.vx *= 0.96;
      pk.vy *= 0.96;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (dist < PLAYER_R + 13) {
        pk.life = 0;
        if (pk.kind === 'shard') {
          state.shards += 1;
          addScore(25, pk.x, pk.y);
        } else if (pk.kind === 'shield') {
          state.shield = 12;
          addFloater(pk.x, pk.y, 'SHIELD', '#6bb8ff');
        } else if (pk.kind === 'rapid') {
          state.rapid = 8;
          addFloater(pk.x, pk.y, 'TRIPLE FIRE', '#ffb84d');
        } else if (pk.kind === 'bomb') {
          state.bombs += 1;
          addFloater(pk.x, pk.y, '+1 BOMB', '#ff5d8f');
        } else if (pk.kind === 'life') {
          state.lives = Math.min(5, state.lives + 1);
          addFloater(pk.x, pk.y, '+1 LIFE', '#7dffb2');
        }
        if (audio) audio.pickup();
      }
    }
    state.pickups = state.pickups.filter((pk) => pk.life > 0);

    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floaters) {
      f.y -= 42 * dt;
      f.life -= dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    return event;
  }

  resetPlayer();
  return { state, reset, startWave, spawnEnemy, useBomb, update };
}
