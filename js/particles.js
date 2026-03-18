'use strict';

import { COLS, BS, CW, CH, MAX_P } from './constants.js';
import { state } from './state.js';
import { SFX } from './audio.js';

// ====== 冲击波 ======
export class Shockwave {
  constructor(x, y, color, maxR) {
    this.x = x; this.y = y; this.color = color;
    this.r = 5; this.maxR = maxR || 180;
    this.life = 1; this.spd = 4 + Math.random() * 3;
  }
  update() { this.r += this.spd; this.life = Math.max(0, 1 - this.r / this.maxR); return this.life > 0; }
  draw(c) {
    c.save(); c.globalAlpha = this.life * 0.5; c.strokeStyle = this.color;
    c.shadowColor = this.color; c.shadowBlur = 25; c.lineWidth = Math.max(0.5, 4 * this.life);
    c.beginPath(); c.arc(this.x, this.y, this.r, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = this.life * 0.3; c.lineWidth = Math.max(0.3, 1.5 * this.life);
    c.strokeStyle = '#ffffff';
    c.beginPath(); c.arc(this.x, this.y, this.r, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
}

// ====== 光柱 ======
export class Beam {
  constructor(x, y, h, color, type) {
    this.x = x; this.y = y; this.h = h;
    this.color = color; this.type = type;
    this.life = 1;
    this.width = type === 'drop' ? 4 : CW;
    this.decay = type === 'drop' ? 0.025 : 0.02;
  }
  update() { this.life -= this.decay; return this.life > 0; }
  draw(c) {
    c.save();
    const a = Math.max(0, this.life);
    if (this.type === 'drop') {
      const grd = c.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
      grd.addColorStop(0, 'transparent');
      grd.addColorStop(0.3, this.color);
      grd.addColorStop(0.7, this.color);
      grd.addColorStop(1, '#ffffff');
      c.globalAlpha = a * 0.6;
      c.fillStyle = grd;
      c.shadowColor = this.color;
      c.shadowBlur = 20;
      const w = this.width * (1 + (1 - a) * 3);
      c.fillRect(this.x - w / 2, this.y, w, this.h);
      c.globalAlpha = a * 0.4;
      c.fillStyle = '#ffffff';
      c.fillRect(this.x - 1, this.y, 2, this.h);
    } else {
      c.globalAlpha = a * 0.5;
      const grd = c.createLinearGradient(0, this.y - 2, 0, this.y + 2);
      grd.addColorStop(0, 'transparent');
      grd.addColorStop(0.5, this.color);
      grd.addColorStop(1, 'transparent');
      c.fillStyle = grd;
      c.shadowColor = this.color;
      c.shadowBlur = 25;
      const lh = 6 * a;
      c.fillRect(0, this.y - lh / 2, CW, lh);
      c.globalAlpha = a * 0.7;
      c.fillStyle = '#ffffff';
      c.fillRect(0, this.y - 0.5, CW, 1);
    }
    c.shadowBlur = 0;
    c.restore();
  }
}

// ====== 粒子 ======
export class Particle {
  constructor(x, y, color, type) {
    this.x = x; this.y = y; this.px = x; this.py = y;
    this.color = color; this.type = type; this.life = 1;
    this.rot = 0; this.rotSpd = 0;
    const L = state.level;

    switch (type) {
      case 'explode': {
        const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * (5 + L * 0.5);
        this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s - 4 - L * 0.3;
        this.size = 2 + Math.random() * 4; this.decay = 0.008 + Math.random() * 0.015;
        this.grav = 0.1; this.rot = Math.random() * 6.28; this.rotSpd = (Math.random() - 0.5) * 0.4;
        break;
      }
      case 'spark': {
        this.vx = (Math.random() - 0.5) * (12 + L); this.vy = -Math.random() * (10 + L * 0.5) - 4;
        this.size = 1.5 + Math.random() * 2; this.decay = 0.01 + Math.random() * 0.018;
        this.grav = 0.16; break;
      }
      case 'trail': {
        this.vx = (Math.random() - 0.5) * 0.8; this.vy = -0.5 - Math.random() * 2;
        this.size = 1 + Math.random() * 2.5; this.decay = 0.02 + Math.random() * 0.02; this.grav = 0; break;
      }
      case 'wave': {
        this.vx = (Math.random() - 0.5) * 18; this.vy = (Math.random() - 0.5) * 2;
        this.size = 5 + Math.random() * 10; this.decay = 0.012 + Math.random() * 0.01; this.grav = 0; break;
      }
      case 'glow': {
        const a = Math.random() * 6.28, s = 0.3 + Math.random() * 2;
        this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s - 1;
        this.size = 4 + Math.random() * 8; this.decay = 0.005 + Math.random() * 0.008; this.grav = 0.02; break;
      }
      case 'ember': {
        this.vx = (Math.random() - 0.5) * 2; this.vy = -0.3 - Math.random() * 2.5;
        this.size = 0.6 + Math.random() * 1.5; this.decay = 0.003 + Math.random() * 0.006;
        this.grav = -0.015; this.flicker = Math.random() * 6.28; break;
      }
      case 'ring': {
        this.radius = 3; this.maxR = 60 + Math.random() * 50 + L * 5; this.expSpd = 2.5 + Math.random() * 2 + L * 0.2;
        this.vx = 0; this.vy = 0; this.size = 0; this.decay = 0; this.grav = 0; break;
      }
      case 'lightning': {
        this.width = CW; this.segs = []; this.vx = 0; this.vy = 0; this.size = 0;
        this.decay = 0.03 + Math.random() * 0.02; this.grav = 0;
        const n = 15 + Math.floor(Math.random() * 12);
        for (let i = 0; i <= n; i++) this.segs.push({ x: (i / n) * this.width, y: (Math.random() - 0.5) * 24 });
        break;
      }
      case 'streak': {
        const a = Math.random() * 6.28, s = 8 + Math.random() * 10 + L * 0.8;
        this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s;
        this.size = 1 + Math.random() * 1.5; this.decay = 0.015 + Math.random() * 0.01;
        this.grav = 0; this.len = 10 + Math.random() * 20; break;
      }
      case 'hexagon': {
        const a = Math.random() * 6.28, s = 1 + Math.random() * 3;
        this.vx = Math.cos(a) * s; this.vy = Math.sin(a) * s - 2;
        this.size = 4 + Math.random() * 6; this.decay = 0.006 + Math.random() * 0.008;
        this.grav = 0.03; this.rot = Math.random() * 6.28; this.rotSpd = (Math.random() - 0.5) * 0.1;
        break;
      }
      case 'dust': {
        this.vx = (Math.random() - 0.5) * 4; this.vy = -0.2 - Math.random() * 1.5;
        this.size = 1 + Math.random() * 2.5; this.decay = 0.015 + Math.random() * 0.015;
        this.grav = 0.02; this.baseAlpha = 0.3 + Math.random() * 0.3; break;
      }
      default: {
        // 未知粒子类型：安全初始化，快速衰减
        this.vx = 0; this.vy = 0; this.size = 1; this.decay = 0.05; this.grav = 0; break;
      }
    }
  }

  update() {
    this.px = this.x; this.py = this.y;
    if (this.type === 'ring') {
      this.radius += this.expSpd; this.life = Math.max(0, 1 - this.radius / this.maxR); return this.life > 0;
    }
    if (this.type === 'lightning') {
      this.life -= this.decay;
      this.segs.forEach(s => { s.y += (Math.random() - 0.5) * 6; });
      return this.life > 0;
    }
    this.x += this.vx; this.y += this.vy;
    if (this.grav) this.vy += this.grav;
    this.life -= this.decay;
    if (this.type === 'ember') this.flicker += 0.18;
    if (this.rotSpd) this.rot += this.rotSpd;
    if (this.type !== 'streak') this.size *= 0.99;
    return this.life > 0 && (this.size > 0.2 || this.type === 'ember' || this.type === 'streak');
  }

  draw(c) {
    c.save();
    const a = Math.max(0, this.life);

    switch (this.type) {
      case 'ring':
        c.globalAlpha = a * 0.5; c.strokeStyle = this.color; c.shadowColor = this.color;
        c.shadowBlur = 18; c.lineWidth = Math.max(0.5, 3 * a);
        c.beginPath(); c.arc(this.x, this.y, this.radius, 0, Math.PI * 2); c.stroke();
        break;

      case 'lightning':
        c.globalAlpha = a * 0.7; c.strokeStyle = this.color; c.shadowColor = this.color;
        c.shadowBlur = 25; c.lineWidth = 3 * a;
        c.beginPath();
        this.segs.forEach((s, i) => { i === 0 ? c.moveTo(s.x, this.y + s.y) : c.lineTo(s.x, this.y + s.y); });
        c.stroke();
        c.globalAlpha = a * 0.9; c.strokeStyle = '#fff'; c.shadowBlur = 10; c.lineWidth = 1.5 * a;
        c.beginPath();
        this.segs.forEach((s, i) => { i === 0 ? c.moveTo(s.x, this.y + s.y) : c.lineTo(s.x, this.y + s.y); });
        c.stroke();
        break;

      case 'wave':
        c.globalAlpha = a * 0.6; c.fillStyle = this.color; c.shadowColor = this.color;
        c.shadowBlur = 22;
        c.fillRect(this.x - this.size / 2, this.y - 2, this.size, 4);
        break;

      case 'glow': {
        c.globalAlpha = a * 0.5;
        const g = c.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
        g.addColorStop(0, this.color); g.addColorStop(0.4, this.color + '66'); g.addColorStop(1, 'transparent');
        c.fillStyle = g;
        c.fillRect(this.x - this.size, this.y - this.size, this.size * 2, this.size * 2);
        break;
      }

      case 'ember': {
        const f = 0.5 + 0.5 * Math.sin(this.flicker);
        c.globalAlpha = a * f * 0.9; c.fillStyle = this.color; c.shadowColor = this.color;
        c.shadowBlur = 8;
        c.beginPath(); c.arc(this.x, this.y, this.size, 0, Math.PI * 2); c.fill();
        break;
      }

      case 'spark': {
        c.globalAlpha = a * 0.9;
        const dx = this.x - this.px, dy = this.y - this.py, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 1) {
          const g = c.createLinearGradient(this.px, this.py, this.x, this.y);
          g.addColorStop(0, 'transparent'); g.addColorStop(1, this.color);
          c.strokeStyle = g; c.lineWidth = this.size * 0.7;
          c.beginPath(); c.moveTo(this.px, this.py); c.lineTo(this.x, this.y); c.stroke();
        }
        c.fillStyle = '#fff'; c.shadowColor = this.color; c.shadowBlur = 14;
        c.beginPath(); c.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2); c.fill();
        break;
      }

      case 'explode':
        c.globalAlpha = a * 0.85; c.translate(this.x, this.y); c.rotate(this.rot);
        c.fillStyle = this.color; c.shadowColor = this.color; c.shadowBlur = 10;
        { const s = Math.max(0.5, this.size); c.fillRect(-s / 2, -s / 2, s, s); }
        break;

      case 'streak': {
        c.globalAlpha = a * 0.8;
        const dx = this.vx, dy = this.vy;
        const mag = Math.sqrt(dx * dx + dy * dy);
        const nx = -dx / mag * this.len * a, ny = -dy / mag * this.len * a;
        const g = c.createLinearGradient(this.x + nx, this.y + ny, this.x, this.y);
        g.addColorStop(0, 'transparent'); g.addColorStop(1, this.color);
        c.strokeStyle = g; c.lineWidth = this.size; c.shadowColor = this.color; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(this.x + nx, this.y + ny); c.lineTo(this.x, this.y); c.stroke();
        c.fillStyle = '#fff'; c.shadowBlur = 8;
        c.beginPath(); c.arc(this.x, this.y, this.size * 0.6, 0, Math.PI * 2); c.fill();
        break;
      }

      case 'hexagon': {
        c.globalAlpha = a * 0.7; c.translate(this.x, this.y); c.rotate(this.rot);
        c.strokeStyle = this.color; c.shadowColor = this.color; c.shadowBlur = 10;
        c.lineWidth = 1.5 * a;
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = Math.PI / 3 * i - Math.PI / 6;
          const hx = Math.cos(angle) * this.size, hy = Math.sin(angle) * this.size;
          i === 0 ? c.moveTo(hx, hy) : c.lineTo(hx, hy);
        }
        c.closePath(); c.stroke();
        break;
      }

      default:
        if (this.type === 'dust') {
          c.globalAlpha = a * (this.baseAlpha || 0.3); c.fillStyle = this.color;
          c.beginPath(); c.arc(this.x, this.y, Math.max(0.3, this.size), 0, Math.PI * 2); c.fill();
        } else {
          c.globalAlpha = a * 0.8; c.fillStyle = this.color; c.shadowColor = this.color; c.shadowBlur = 6;
          c.beginPath(); c.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2); c.fill();
        }
    }
    c.restore();
  }
}

// ====== 消除文字 ======
export class TextFX {
  constructor(x, y, text, color, big) {
    this.x = x; this.y = y; this.text = text; this.color = color; this.life = 1;
    this.vy = -1; this.decay = 0.01; this.scale = big ? 2.5 : 1.8; this.tgtScale = 1; this.big = big;
  }
  update() {
    this.y += this.vy; this.vy *= 0.98; this.life -= this.decay;
    this.scale += (this.tgtScale - this.scale) * 0.12;
    return this.life > 0;
  }
  draw(c) {
    c.save(); const a = Math.max(0, this.life);
    c.globalAlpha = a; c.translate(this.x, this.y); c.scale(this.scale, this.scale);
    const fs = this.big ? 24 : 18;
    c.font = `bold ${fs}px TechMono, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = this.color; c.shadowBlur = 25 + 15 * Math.sin(this.life * 12);
    c.fillStyle = this.color; c.fillText(this.text, 0, 0);
    c.globalAlpha = a * 0.5; c.shadowBlur = 0; c.fillStyle = '#fff'; c.fillText(this.text, 0, 0);
    c.restore();
  }
}

// ====== 粒子生成函数 ======
let clearSfxPlayed = false;

export function resetClearSfx() { clearSfxPlayed = false; }

export function spawnClear(row, total, board, particles, shockwaves, beams, theme) {
  const isT = total >= 4, cy = row * BS + BS / 2;
  if (!clearSfxPlayed) {
    clearSfxPlayed = true;
    SFX.particleBurst(total);
    SFX.lightning();
    SFX.ring();
  }
  for (let col = 0; col < COLS; col++) {
    if (particles.length >= MAX_P) break;
    const cc = board[row][col]; if (!cc) continue;
    const cx = col * BS + BS / 2;
    const ec = isT ? 14 : 8 + state.level;
    for (let i = 0; i < ec; i++) particles.push(new Particle(cx, cy, cc, 'explode'));
    const sc = isT ? 10 : 5 + Math.floor(state.level / 2);
    for (let i = 0; i < sc; i++) particles.push(new Particle(cx, cy, '#ffffff', 'spark'));
    for (let i = 0; i < 3; i++) particles.push(new Particle(cx, cy, cc, 'spark'));
    particles.push(new Particle(cx, cy, cc, 'wave'));
    particles.push(new Particle(cx, cy, cc, 'glow'));
    for (let i = 0; i < 4; i++) particles.push(new Particle(cx, cy, cc, 'ember'));
    if (state.level >= 5) {
      for (let i = 0; i < 2; i++) particles.push(new Particle(cx, cy, theme.accent, 'streak'));
    }
    if (state.level >= 8) {
      particles.push(new Particle(cx, cy, theme.accent, 'hexagon'));
    }
  }
  const rx = CW / 2;
  particles.push(new Particle(rx, cy, '#00f0ff', 'ring'));
  if (state.level >= 3) particles.push(new Particle(rx, cy, theme.accent, 'ring'));
  particles.push(new Particle(0, cy, isT ? '#ff2060' : theme.accent, 'lightning'));
  shockwaves.push(new Shockwave(rx, cy, theme.accent, isT ? 280 : 150 + state.level * 10));
  SFX.shockwave();
  beams.push(new Beam(rx, cy, 0, isT ? '#ff2060' : theme.accent, 'laser'));
  if (isT) {
    shockwaves.push(new Shockwave(rx, cy, '#ff2060', 350));
    shockwaves.push(new Shockwave(rx, cy, '#ffffff', 200));
  }
}

export function spawnLand(piece, particles, beams, theme) {
  piece.blocks.forEach(([bx, by]) => {
    if (particles.length >= MAX_P) return;
    const px = (piece.x + bx) * BS + BS / 2, py = (piece.y + by) * BS + BS;
    for (let i = 0; i < 5; i++) particles.push(new Particle(px, py, piece.color, 'trail'));
    particles.push(new Particle(px, py, '#ffffff', 'spark'));
    if (state.level >= 6) particles.push(new Particle(px, py, theme.accent, 'ember'));
    for (let i = 0; i < 3; i++) particles.push(new Particle(px, py, 'rgba(200,200,220,0.5)', 'dust'));
  });
  if (state.level >= 3) {
    let maxY = 0;
    piece.blocks.forEach(([bx, by]) => {
      maxY = Math.max(maxY, piece.y + by);
    });
    const cx = (piece.x + 1.5) * BS;
    const topY = 0;
    const botY = (maxY + 1) * BS;
    beams.push(new Beam(cx, topY, botY, piece.color, 'drop'));
  }
}

export function spawnLevelUp(particles, shockwaves, theme) {
  const cx = CW / 2, cy = CH / 2;
  for (let i = 0; i < 40; i++) particles.push(new Particle(cx, cy, theme.accent, 'explode'));
  for (let i = 0; i < 25; i++) particles.push(new Particle(cx, cy, '#ffffff', 'spark'));
  for (let i = 0; i < 15; i++) particles.push(new Particle(cx, cy, theme.accent, 'streak'));
  for (let i = 0; i < 8; i++) particles.push(new Particle(cx, cy, theme.accent, 'hexagon'));
  shockwaves.push(new Shockwave(cx, cy, theme.accent, 300));
  shockwaves.push(new Shockwave(cx, cy, '#ffffff', 200));
}
