// Canvas painting: a neon void arena, bold geometric mites, and a HUD that
// reads at a glance — score top-centre, lives in the top-left corner, wave
// top-right, and a game-over panel with the final score.
import { COLORS, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
  }
  fit();

  function poly(x, y, r, sides, rot) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBackground(state) {
    ctx.fillStyle = COLORS.void;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= VIEW_W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIEW_H);
      ctx.stroke();
    }
    for (let y = 0; y <= VIEW_H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      ctx.stroke();
    }
    for (const s of state.stars) {
      const tw = 0.5 + 0.5 * Math.sin(state.time * 2 + s.tw);
      ctx.fillStyle = 'rgba(180,210,255,' + (0.25 + tw * 0.55).toFixed(2) + ')';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.strokeStyle = 'rgba(93,242,255,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, VIEW_W - 12, VIEW_H - 12);
  }

  function drawPlayer(state) {
    const p = state.player;
    if (!p || !p.alive) return;
    if (state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0 && state.shield <= 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-13, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-13, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(2, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    if (state.shield > 0) {
      ctx.strokeStyle = COLORS.shield;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 26 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawEnemy(e, time) {
    const flash = e.flash > 0;
    if (e.kind === 'drifter') {
      ctx.fillStyle = flash ? '#ffffff' : COLORS.drifter;
      poly(e.x, e.y, e.r, 4, e.t * 1.6);
      ctx.fill();
      ctx.fillStyle = '#2b0a18';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.fillStyle = flash ? '#ffffff' : COLORS.weaver;
      poly(e.x, e.y, e.r, 3, e.t * 3.2);
      ctx.fill();
      ctx.fillStyle = '#331d00';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter' || e.kind === 'mite') {
      ctx.fillStyle = flash ? '#ffffff' : COLORS.splitter;
      poly(e.x, e.y, e.r, 6, e.t * 0.9);
      ctx.fill();
      ctx.strokeStyle = '#e9dcff';
      ctx.lineWidth = 2;
      poly(e.x, e.y, e.r * 0.55, 6, -e.t * 1.4);
      ctx.stroke();
    } else if (e.kind === 'sentinel') {
      ctx.fillStyle = flash ? '#ffffff' : COLORS.sentinel;
      poly(e.x, e.y, e.r, 5, e.t * 0.7);
      ctx.fill();
      ctx.fillStyle = '#ffe1e1';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.danger;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boss') {
      ctx.fillStyle = flash ? '#ffffff' : COLORS.boss;
      poly(e.x, e.y, e.r, 8, e.t * 0.5);
      ctx.fill();
      ctx.fillStyle = '#3d071a';
      poly(e.x, e.y, e.r * 0.68, 8, -e.t * 0.8);
      ctx.fill();
      ctx.fillStyle = '#ffd6e7';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.danger;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.maxHp > 1 && e.kind !== 'boss') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(e.x - e.r, e.y - e.r - 9, (e.r * 2 * e.hp) / e.maxHp, 3.5);
    }
  }

  function drawPickup(pk, time) {
    const bob = Math.sin(time * 4 + pk.x) * 2;
    const y = pk.y + bob;
    if (pk.kind === 'shard') {
      ctx.fillStyle = COLORS.shard;
      poly(pk.x, y, 8, 4, time * 2);
      ctx.fill();
    } else if (pk.kind === 'shield') {
      ctx.strokeStyle = COLORS.shield;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pk.x, y, 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pk.kind === 'rapid') {
      ctx.fillStyle = COLORS.weaver;
      ctx.fillRect(pk.x - 8, y - 3, 16, 6);
      ctx.fillRect(pk.x - 3, y - 8, 6, 16);
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = COLORS.drifter;
      ctx.beginPath();
      ctx.arc(pk.x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('B', pk.x, y + 0.5);
    } else if (pk.kind === 'life') {
      ctx.fillStyle = COLORS.core;
      ctx.beginPath();
      ctx.arc(pk.x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06351c';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', pk.x, y);
    }
  }

  function drawHud(state, best) {
    ctx.textBaseline = 'top';
    // Lives, top-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('LIVES', 22, 16);
    for (let i = 0; i < state.lives; i++) {
      const x = 30 + i * 30;
      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.moveTo(x + 9, 42);
      ctx.lineTo(x, 58);
      ctx.lineTo(x + 18, 58);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('BOMBS ' + state.bombs, 22, 68);
    if (state.shield > 0) {
      ctx.fillStyle = COLORS.shield;
      ctx.fillText('SHIELD ' + Math.ceil(state.shield) + 's', 22, 88);
    }
    if (state.rapid > 0) {
      ctx.fillStyle = COLORS.weaver;
      ctx.fillText('TRIPLE ' + Math.ceil(state.rapid) + 's', 22, 108);
    }
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('SCORE', VIEW_W / 2, 14);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(String(state.score), VIEW_W / 2, 32);
    if (state.combo > 1) {
      ctx.fillStyle = COLORS.shard;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('COMBO x' + state.combo.toFixed(1), VIEW_W / 2, 78);
    }
    ctx.fillStyle = COLORS.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('BEST ' + Math.max(best, state.score), VIEW_W / 2, 104);
    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('WAVE', VIEW_W - 22, 16);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(String(state.wave), VIEW_W - 22, 32);
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('SHARDS ' + state.shards, VIEW_W - 22, 80);
    ctx.fillText('KILLS ' + state.kills, VIEW_W - 22, 100);
    if (state.boss) {
      const w = 520;
      const frac = Math.max(0, state.boss.hp / state.boss.maxHp);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect((VIEW_W - w) / 2, 136, w, 12);
      ctx.fillStyle = COLORS.boss;
      ctx.fillRect((VIEW_W - w) / 2, 136, w * frac, 12);
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE MAW', VIEW_W / 2, 118);
    }
    if (state.bannerTimer > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.text;
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      ctx.fillText(state.banner, VIEW_W / 2, VIEW_H / 2 - 120);
      ctx.globalAlpha = 1;
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,14,34,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(93,242,255,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    panel(290, 120, 700, 470);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.player;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('VOID HARVEST', VIEW_W / 2, 150);
    ctx.fillStyle = COLORS.shard;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('P R I S M   R U N', VIEW_W / 2, 224);
    ctx.fillStyle = COLORS.text;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Blast the void mites. Harvest their prism shards.', VIEW_W / 2, 282);
    ctx.fillText('Skim close for GRAZE combos — risk pays.', VIEW_W / 2, 310);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows — move        Mouse — aim', VIEW_W / 2, 356);
    ctx.fillText('Hold Mouse / Space — fire     B — bomb     P — pause     M — mute', VIEW_W / 2, 384);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW_W / 2, 440);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('BEST ' + best + '   ·   3 lives   ·   a boss every 5 waves', VIEW_W / 2, 492);
    ctx.fillText('Pink Drifter · Orange Weaver · Violet Splitter · Red Sentinel', VIEW_W / 2, 522);
  }

  function drawPaused() {
    panel(440, 250, 400, 200);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 285);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('P or Esc to resume · R to restart', VIEW_W / 2, 352);
  }

  function drawOver(state, best) {
    panel(340, 150, 600, 430);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('GAME OVER', VIEW_W / 2, 182);
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', VIEW_W / 2, 262);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(String(state.score), VIEW_W / 2, 284);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('BEST ' + Math.max(best, state.score), VIEW_W / 2, 366);
    ctx.fillText('Wave ' + state.wave + '  ·  Kills ' + state.kills + '  ·  Shards ' + state.shards + '  ·  Grazes ' + state.grazes, VIEW_W / 2, 400);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', VIEW_W / 2, 464);
  }

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(state);
    for (const pk of state.pickups) drawPickup(pk, state.time);
    for (const e of state.enemies) drawEnemy(e, state.time);
    ctx.fillStyle = '#ffe45d';
    for (const b of state.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.danger;
    for (const b of state.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd6d6';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.danger;
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    drawPlayer(state);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255,90,110,' + (state.flash * 0.5).toFixed(2) + ')';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) {
      drawHud(state, best);
      drawTitle(state, best);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) {
      drawHud(state, best);
      drawOver(state, best);
    }
  }

  return { draw };
}
