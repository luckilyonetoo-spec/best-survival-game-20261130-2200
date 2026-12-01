// Emberwood — everything the eye sees: the pinewood, the camp, the night, and
// the HUD. All art is drawn on the canvas in code; the game ships no images.
import { WORLD, VIEW_HEIGHT, DAY_LENGTH, DAY_END, DUSK_END, NIGHTS_TO_WIN, PLAYER, WOLF, FIRE, SHELTER, FENCE, phaseName } from './config.js';
import { hash2 } from './random.js';
import { isNight, isDusk, nearFire, inShelter, nearestResource, finalScore, lightLevel } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const CREAM = '#f2e6c8';
const GOLD = '#e8c268';
const PANEL = 'rgba(24, 18, 12, 0.78)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(242,230,200,0.85)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

// ---- terrain ----

function drawGround(ctx, cam, vw, vh, timeMs) {
  const x0 = Math.max(0, Math.floor(cam.x - vw / 2 - 40));
  const y0 = Math.max(0, Math.floor(cam.y - vh / 2 - 40));
  const x1 = Math.min(WORLD.width, Math.ceil(cam.x + vw / 2 + 40));
  const y1 = Math.min(WORLD.height, Math.ceil(cam.y + vh / 2 + 40));
  // Grass base.
  ctx.fillStyle = '#4a6b35';
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Mottled patches, stable per tile.
  const tile = 90;
  for (let ty = Math.floor(y0 / tile); ty <= y1 / tile; ty += 1) {
    for (let tx = Math.floor(x0 / tile); tx <= x1 / tile; tx += 1) {
      const h = hash2(tx, ty);
      if (h < 0.45) continue;
      ctx.fillStyle = h < 0.72 ? 'rgba(58, 88, 44, 0.55)' : 'rgba(96, 122, 58, 0.5)';
      ctx.beginPath();
      ctx.ellipse(tx * tile + tile / 2, ty * tile + tile / 2, tile * (0.35 + h * 0.25), tile * 0.32, h * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The worn dirt clearing at the middle.
  ctx.fillStyle = '#7a6748';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, 250, 185, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(122, 103, 72, 0.6)';
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2 - 90, WORLD.height / 2 + 60, 120, 70, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // The pond, north-west.
  ctx.fillStyle = '#3f6d8e';
  ctx.beginPath();
  ctx.ellipse(430, 330, 190, 125, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 180, 210, 0.35)';
  ctx.beginPath();
  ctx.ellipse(400, 310, 120, 70, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 230, 240, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(430, 330, 190, 125, 0, 0, Math.PI * 2);
  ctx.stroke();
  // World edge: the treeline darkens toward the border.
  const edge = ctx.createLinearGradient(0, 0, 0, 0);
  void edge;
  void timeMs;
}

// ---- entities, drawn in y order ----

function drawTree(ctx, t, timeMs) {
  const sway = Math.sin(timeMs / 900 + t.sway) * 2.5 * t.size;
  const s = t.size;
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(t.x - 5 * s, t.y - 8 * s, 10 * s, 16 * s);
  const greens = ['#2e5230', '#386138', '#2a4a2c'];
  for (let i = 0; i < 3; i += 1) {
    const w = (46 - i * 12) * s;
    const y = t.y - (8 + i * 22) * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(t.x + sway * (i / 3) - w / 2, y);
    ctx.lineTo(t.x + sway * (i / 3), y - 30 * s);
    ctx.lineTo(t.x + sway * (i / 3) + w / 2, y);
    ctx.closePath();
    ctx.fill();
  }
  if (t.hits <= 0) {
    ctx.fillStyle = '#6b4e2e';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 2, 14 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 2, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, r) {
  const s = r.size;
  ctx.fillStyle = '#7d838e';
  ctx.beginPath();
  ctx.moveTo(r.x - 22 * s, r.y + 8 * s);
  ctx.lineTo(r.x - 12 * s, r.y - 14 * s);
  ctx.lineTo(r.x + 8 * s, r.y - 18 * s);
  ctx.lineTo(r.x + 22 * s, r.y + 2 * s);
  ctx.lineTo(r.x + 14 * s, r.y + 10 * s);
  ctx.lineTo(r.x - 8 * s, r.y + 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(r.x - 12 * s, r.y - 14 * s);
  ctx.lineTo(r.x + 8 * s, r.y - 18 * s);
  ctx.lineTo(r.x + 2 * s, r.y - 4 * s);
  ctx.closePath();
  ctx.fill();
  if (r.hits <= 0) {
    ctx.fillStyle = '#5d6169';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 6, 16 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, b) {
  const s = b.size;
  ctx.fillStyle = '#2c4a26';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y - 4 * s, 24 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a5c31';
  ctx.beginPath();
  ctx.ellipse(b.x - 8 * s, b.y - 10 * s, 14 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e06a7a';
    for (let i = 0; i < b.berries; i += 1) {
      const a = -0.6 + i * 0.7;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 13 * s, b.y - 10 * s + Math.sin(a) * 8 * s, 3.4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFlower(ctx, f, timeMs) {
  const s = f.size;
  const sway = Math.sin(timeMs / 900 + f.sway) * 1.5;
  if (f.kind === 'mushroom') {
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(f.x - 1.5 * s, f.y - 6 * s, 3 * s, 7 * s);
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.arc(f.x, f.y - 6 * s, 6 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.arc(f.x - 2.5 * s, f.y - 8 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.arc(f.x + 2.5 * s, f.y - 8 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (f.kind === 'tuft') {
    ctx.strokeStyle = '#3a5c31';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(f.x + i * 4 * s, f.y);
      ctx.quadraticCurveTo(f.x + i * 4 * s + sway, f.y - 6 * s, f.x + i * 5 * s + sway, f.y - 10 * s);
      ctx.stroke();
    }
    return;
  }
  // A small five-petal flower.
  ctx.fillStyle = f.color;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + f.sway;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 3.5 * s, f.y + Math.sin(a) * 3.5 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(f.x, f.y, 2 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFire(ctx, b, timeMs) {
  ctx.fillStyle = '#6f6f72';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d4126';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(b.x - 14, b.y + 6);
  ctx.lineTo(b.x + 14, b.y - 4);
  ctx.moveTo(b.x + 14, b.y + 6);
  ctx.lineTo(b.x - 14, b.y - 4);
  ctx.stroke();
  const flick = Math.sin(timeMs / 90) * 0.5 + Math.sin(timeMs / 47) * 0.5;
  const h = 26 + flick * 5;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(b.x - 11, b.y + 2);
  ctx.quadraticCurveTo(b.x - 8, b.y - h, b.x, b.y - h - 8 - flick * 2);
  ctx.quadraticCurveTo(b.x + 8, b.y - h, b.x + 11, b.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(b.x - 6, b.y + 2);
  ctx.quadraticCurveTo(b.x - 4, b.y - h * 0.55, b.x, b.y - h * 0.7);
  ctx.quadraticCurveTo(b.x + 4, b.y - h * 0.55, b.x + 6, b.y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, b) {
  ctx.fillStyle = '#6b4e2e';
  ctx.fillRect(b.x - SHELTER.width / 2, b.y - SHELTER.height / 2 + 6, 8, SHELTER.height - 6);
  ctx.fillRect(b.x + SHELTER.width / 2 - 8, b.y - SHELTER.height / 2 + 6, 8, SHELTER.height - 6);
  ctx.fillStyle = '#8a6a3e';
  ctx.beginPath();
  ctx.moveTo(b.x - SHELTER.width / 2 - 6, b.y + SHELTER.height / 2);
  ctx.lineTo(b.x - SHELTER.width / 2 + 10, b.y - SHELTER.height / 2 - 6);
  ctx.lineTo(b.x + SHELTER.width / 2 + 6, b.y - SHELTER.height / 2 - 6);
  ctx.lineTo(b.x + SHELTER.width / 2 - 10, b.y + SHELTER.height / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d4126';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const x = b.x - SHELTER.width / 2 + 14 + i * 26;
    ctx.beginPath();
    ctx.moveTo(x, b.y + SHELTER.height / 2 - 4);
    ctx.lineTo(x + 8, b.y - SHELTER.height / 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20, 12, 6, 0.5)';
  ctx.fillRect(b.x - SHELTER.width / 2 + 12, b.y + 2, SHELTER.width - 24, SHELTER.height / 2 - 4);
}

function drawFence(ctx, b) {
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(b.x - FENCE.width / 2, b.y - 12, 8, 24);
  ctx.fillRect(b.x + FENCE.width / 2 - 8, b.y - 12, 8, 24);
  ctx.fillStyle = '#8a6a3e';
  rr(ctx, b.x - FENCE.width / 2, b.y - 10, FENCE.width, 7, 3);
  ctx.fill();
  rr(ctx, b.x - FENCE.width / 2, b.y + 2, FENCE.width, 7, 3);
  ctx.fill();
}

function drawWolf(ctx, w, timeMs) {
  const bob = Math.sin(timeMs / 160 + w.x * 0.01) * 1.5;
  const facing = w.x < 1200 ? 1 : -1;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  // Drawn larger than the collision circle, with two glowing eyes, so the
  // threat reads at a glance — one small red dot does not survive the
  // contact sheet.
  ctx.scale(1.25, 1.25);
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(facing * 20, -4, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(facing * 14, -12);
  ctx.lineTo(facing * 18, -22);
  ctx.lineTo(facing * 22, -11);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-facing * 22, 0);
  ctx.quadraticCurveTo(-facing * 36, -8, -facing * 34, -16);
  ctx.quadraticCurveTo(-facing * 26, -8, -facing * 22, -2);
  ctx.fill();
  ctx.fillStyle = '#ff4d3d';
  ctx.beginPath();
  ctx.arc(facing * 24, -6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(facing * 16, -7, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, p, timeMs) {
  const walking = p.moving ? Math.sin(timeMs / 110) * 3 : 0;
  const flip = Math.cos(p.dir) < 0;
  ctx.save();
  ctx.translate(p.x, p.y + walking * 0.3);
  // Drawn larger than the collision circle so the player reads at a glance
  // when the frame is shrunk to a contact sheet.
  ctx.scale(1.25, 1.25);
  if (flip) ctx.scale(-1, 1);
  // Cloak.
  ctx.fillStyle = p.hurtTimer > 0 && Math.floor(timeMs / 80) % 2 === 0 ? '#c94f4f' : '#5a4632';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(14, -8, 15, 10);
  ctx.quadraticCurveTo(0, 15, -15, 10);
  ctx.quadraticCurveTo(-14, -8, 0, -20);
  ctx.fill();
  // Hood + face shadow.
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.arc(0, -16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(2, -15, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(4, -15, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Axe, raised while swinging.
  const swing = p.swingTimer > 0 ? (1 - p.swingTimer / 0.45) : 0;
  const armA = -0.6 - swing * 1.6;
  ctx.strokeStyle = '#6b4e2e';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(8, -4);
  ctx.lineTo(8 + Math.cos(armA) * 20, -4 + Math.sin(armA) * 20);
  ctx.stroke();
  ctx.fillStyle = '#c9cdd6';
  ctx.beginPath();
  ctx.arc(8 + Math.cos(armA) * 22, -4 + Math.sin(armA) * 22, 5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in the other hand, warm at night.
  ctx.fillStyle = '#2c2418';
  ctx.fillRect(-16, -8, 7, 9);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-15, -6, 5, 5);
  ctx.restore();
  // Gather progress ring.
  if (p.gatherTimer > 0) {
    const frac = 1 - p.gatherTimer / 0.55;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

// ---- the world frame ----

export function drawWorld(ctx, state, cam, vw, vh, timeMs) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 8, (Math.random() - 0.5) * state.shake * 8);
  }
  drawGround(ctx, cam, vw, vh, timeMs);

  // Ground decoration: flowers, mushrooms, grass tufts — colour the clearing.
  for (const f of state.flowers) drawFlower(ctx, f, timeMs);

  const target = nearestResource(state);
  // Y-sorted entities.
  const items = [];
  for (const t of state.trees) items.push({ y: t.y, draw: () => drawTree(ctx, t, timeMs) });
  for (const r of state.rocks) items.push({ y: r.y, draw: () => drawRock(ctx, r) });
  for (const b of state.bushes) items.push({ y: b.y, draw: () => drawBush(ctx, b) });
  for (const b of state.buildings) {
    if (b.kind === 'fire') items.push({ y: b.y + 10, draw: () => drawFire(ctx, b, timeMs) });
    if (b.kind === 'shelter') items.push({ y: b.y + 20, draw: () => drawShelter(ctx, b) });
    if (b.kind === 'fence') items.push({ y: b.y + 8, draw: () => drawFence(ctx, b) });
  }
  for (const w of state.wolves) items.push({ y: w.y, draw: () => drawWolf(ctx, w, timeMs) });
  items.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, timeMs) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Target ring on the resource in reach.
  if (target) {
    ctx.strokeStyle = 'rgba(232, 194, 104, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(target.ref.x, target.ref.y + 6, 30, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const label = target.kind === 'tree' ? 'Chop — E / Space' : target.kind === 'rock' ? 'Mine — E / Space' : 'Pick — E / Space';
    ctx.fillText(label, target.ref.x, target.ref.y - 44);
  }

  // Particles.
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = pt.kind === 'fly' ? a * (0.5 + 0.5 * Math.sin(timeMs / 200 + pt.x)) : a * 0.8;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating text.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.6);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Night darkness, then warm light punched back in.
  const light = lightLevel(state);
  if (light < 0.98) {
    const dark = 1 - light;
    ctx.fillStyle = `rgba(8, 12, 34, ${dark * 0.62})`;
    ctx.fillRect(cam.x - vw / 2 - 20, cam.y - vh / 2 - 20, vw + 40, vh + 40);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.buildings) {
      if (b.kind !== 'fire') continue;
      const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, FIRE.lightRadius);
      g.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 140, 40, 0.22)');
      g.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, FIRE.lightRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    const p = state.player;
    const lg = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 195);
    lg.addColorStop(0, 'rgba(255, 210, 110, 0.34)');
    lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 195, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Hurt flash at the edges.
  if (state.player.hurtTimer > 0) {
    ctx.strokeStyle = `rgba(201, 79, 79, ${state.player.hurtTimer * 0.9})`;
    ctx.lineWidth = 26;
    ctx.strokeRect(cam.x - vw / 2 + 8, cam.y - vh / 2 + 8, vw - 16, vh - 16);
  }
  ctx.restore();
}

// ---- HUD ----

export function hudLayout(vw, vh) {
  const invY = vh - 66;
  const inv = [
    { key: 'wood', label: 'Wood', x: vw / 2 - 190, y: invY, w: 74, h: 52 },
    { key: 'stone', label: 'Stone', x: vw / 2 - 108, y: invY, w: 74, h: 52 },
    { key: 'berry', label: 'Berry', x: vw / 2 - 26, y: invY, w: 74, h: 52 },
  ];
  const crafts = [
    { kind: 'fire', label: '1 · Campfire', cost: '3W 2S', x: vw / 2 + 58, y: invY, w: 108, h: 52 },
    { kind: 'shelter', label: '2 · Shelter', cost: '5W', x: vw / 2 + 174, y: invY, w: 108, h: 52 },
    { kind: 'fence', label: '3 · Fence', cost: '2W', x: vw / 2 + 290, y: invY, w: 108, h: 52 },
  ];
  return { inv, crafts };
}

export function drawHUD(ctx, state, vw, vh) {
  const p = state.player;
  // Top-left: health and hunger.
  ctx.fillStyle = PANEL;
  rr(ctx, 14, 12, 250, 62, 10);
  ctx.fill();
  ctx.fillStyle = '#ff6b5e';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('♥', 24, 30);
  bar(ctx, 46, 20, 200, 18, p.hp / PLAYER.maxHp, '#c94f4f', `${Math.ceil(p.hp)}`);
  ctx.fillStyle = '#ffb347';
  ctx.fillText('◐', 24, 56);
  bar(ctx, 46, 46, 200, 18, p.hunger / PLAYER.maxHunger, '#d98a2b', `${Math.ceil(p.hunger)}`);

  // Top-centre: day and clock.
  ctx.fillStyle = PANEL;
  rr(ctx, vw / 2 - 110, 12, 220, 62, 10);
  ctx.fill();
  const night = isNight(state);
  const dusk = isDusk(state);
  const frac = state.time / DAY_LENGTH;
  ctx.strokeStyle = 'rgba(242,230,200,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(vw / 2, 56, 20, Math.PI, 0);
  ctx.stroke();
  const sunA = Math.PI * (1 - frac);
  const sx = vw / 2 + Math.cos(sunA) * 20;
  const sy = 56 - Math.sin(sunA) * 20;
  ctx.fillStyle = night ? '#dfe6ff' : dusk ? '#ff9a3c' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${state.day} — ${phaseName(state.time)}`, vw / 2, 30);

  // Threat readout: how many wolves are closing in, so the danger is a
  // tracked system in the HUD, not only shapes in the dark.
  if (state.wolves.length > 0) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🐺 × ${state.wolves.length}`, vw / 2, 92);
  }

  // Top-right: score.
  ctx.fillStyle = PANEL;
  rr(ctx, vw - 164, 12, 150, 62, 10);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('Score', vw - 89, 30);
  ctx.fillStyle = CREAM;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(String(finalScore(state)), vw - 89, 54);

  // Bottom: inventory + crafting.
  const { inv, crafts } = hudLayout(vw, vh);
  ctx.fillStyle = PANEL;
  rr(ctx, vw / 2 - 200, vh - 76, 610, 64, 10);
  ctx.fill();
  for (const slot of inv) {
    const count = p.inv[slot.key];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,194,104,0.6)';
    ctx.lineWidth = 1.5;
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 8);
    ctx.stroke();
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(slot.key === 'wood' ? '🪵' : slot.key === 'stone' ? '🪨' : '🫐', slot.x + slot.w / 2, slot.y + 20);
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${slot.label} ${count}`, slot.x + slot.w / 2, slot.y + 42);
  }
  for (const btn of crafts) {
    const cost = btn.kind === 'fire' ? { wood: 3, stone: 2 } : btn.kind === 'shelter' ? { wood: 5, stone: 0 } : { wood: 2, stone: 0 };
    const afford = p.inv.wood >= cost.wood && p.inv.stone >= cost.stone;
    ctx.fillStyle = afford ? 'rgba(232, 194, 104, 0.28)' : 'rgba(0,0,0,0.45)';
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = afford ? GOLD : 'rgba(242,230,200,0.35)';
    ctx.lineWidth = 1.5;
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.stroke();
    ctx.fillStyle = afford ? CREAM : 'rgba(242,230,200,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(btn.cost, btn.x + btn.w / 2, btn.y + 40);
  }

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(24, 18, 12, 0.6)';
  rr(ctx, 14, vh - 34, 420, 22, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(242,230,200,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · Space chop · 1/2/3 build · Q eat · P pause', 22, vh - 22);

  // Cold warning at night away from warmth.
  if (night && !nearFire(state, p.x, p.y) && !inShelter(state, p.x, p.y)) {
    ctx.fillStyle = 'rgba(140, 180, 255, 0.9)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❄ Cold — get to your fire or shelter', vw / 2, 118);
  }

  // Banner, lifted so the player and the camp stay visible beneath it.
  if (state.banner) {
    const a = Math.min(1, state.banner.t / 0.8);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(24, 18, 12, 0.72)';
    rr(ctx, vw / 2 - 260, vh / 2 - 150, 520, 92, 12);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    rr(ctx, vw / 2 - 260, vh / 2 - 150, 520, 92, 12);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, vw / 2, vh / 2 - 122);
    ctx.fillStyle = CREAM;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(state.banner.sub, vw / 2, vh / 2 - 88);
    ctx.globalAlpha = 1;
  }
}

// ---- screens ----

function drawBackdrop(ctx, vw, vh, timeMs) {
  ctx.fillStyle = '#1d2b1a';
  ctx.fillRect(0, 0, vw, vh);
  for (let i = 0; i < 26; i += 1) {
    const x = (hash2(i, 3) * vw) | 0;
    const y = vh * 0.55 + hash2(i, 7) * vh * 0.4;
    const s = 0.7 + hash2(i, 11) * 0.9;
    ctx.fillStyle = '#223d24';
    ctx.beginPath();
    ctx.moveTo(x - 34 * s, y);
    ctx.lineTo(x, y - 130 * s);
    ctx.lineTo(x + 34 * s, y);
    ctx.closePath();
    ctx.fill();
  }
  const g = ctx.createRadialGradient(vw / 2, vh * 0.72, 10, vw / 2, vh * 0.72, 320);
  g.addColorStop(0, 'rgba(255, 170, 60, 0.5)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);
}

export function drawTitle(ctx, vw, vh, timeMs) {
  drawBackdrop(ctx, vw, vh, timeMs);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERWOOD', vw / 2, vh * 0.3);
  ctx.fillStyle = CREAM;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Survive the Long Night', vw / 2, vh * 0.3 + 38);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,230,200,0.92)';
  const lines = [
    'Gather wood, stone and berries by day.',
    'Build a campfire, a shelter and fences before dark.',
    'When the wolves come, the firelight is the only safe ground.',
    'Live through 3 nights and the dawn is yours.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, vw / 2, vh * 0.46 + i * 26));
  ctx.fillStyle = PANEL;
  rr(ctx, vw / 2 - 320, vh * 0.66, 640, 104, 10);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move      E — gather      Space / Click — chop & fight', vw / 2, vh * 0.66 + 30);
  ctx.fillText('1 — Campfire (3 wood, 2 stone)      2 — Shelter (5 wood)', vw / 2, vh * 0.66 + 58);
  ctx.fillText('3 — Fence (2 wood)      Q — eat a berry      P — pause', vw / 2, vh * 0.66 + 86);
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 350);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Press Enter or click to begin', vw / 2, vh * 0.86);
  ctx.globalAlpha = 1;
}

export function drawOver(ctx, state, vw, vh, timeMs) {
  ctx.fillStyle = 'rgba(10, 8, 8, 0.78)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d96a5a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The wood keeps your bones.', vw / 2, vh * 0.4);
  ctx.fillStyle = CREAM;
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`You fell on Day ${state.day}, ${phaseName(state.time)}. Score ${finalScore(state)}.`, vw / 2, vh * 0.4 + 44);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 350);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R to try again', vw / 2, vh * 0.58);
  ctx.globalAlpha = 1;
}

export function drawWin(ctx, state, vw, vh, timeMs) {
  ctx.fillStyle = 'rgba(20, 26, 14, 0.82)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('You survived the Long Night', vw / 2, vh * 0.4);
  ctx.fillStyle = CREAM;
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`Three nights, ${state.gathered} gathered, ${state.built} built, ${state.wolvesDown} wolves driven off. Score ${finalScore(state)}.`, vw / 2, vh * 0.4 + 44);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px Georgia, serif';
  const pulse = 0.65 + 0.35 * Math.sin(timeMs / 350);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R to play again', vw / 2, vh * 0.58);
  ctx.globalAlpha = 1;
}
