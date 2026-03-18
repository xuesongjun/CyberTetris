'use strict';

import {
  COLS, ROWS, BS, CW, CH,
  BLOCK_GRADIENTS, LOCK_DELAY
} from './constants.js';
import { state } from './state.js';
import {
  getCur, getDOM, hexToRgb, getGhostY,
  getParticles, getTexts, getShockwaves, getBeams, getBgParticles,
  getFlashSet, getFlashT, getFlashStart, getShake, getScreenFlash,
  setShake, setScreenFlash, decFlashT, isOnGround, getLockTimer
} from './game.js';
import { getBoard as getBoardData } from './board.js';

// ====== 背景绘制 ======
export function drawBg() {
  const dom = getDOM();
  const bgCtx = dom.bgCtx;
  const bgCvs = dom.bgCvs;
  const theme = state.theme;
  const level = state.level;
  const gameTime = state.gameTime;
  const bgParticles = getBgParticles();
  const bg = theme.bg;

  bgCtx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
  bgCtx.fillRect(0, 0, bgCvs.width, bgCvs.height);

  // 网格
  const gridAlpha = 0.02 + level * 0.003;
  bgCtx.strokeStyle = `rgba(${hexToRgb(theme.accent)},${gridAlpha})`;
  bgCtx.lineWidth = 0.5;
  const gs = 40;
  const offsetY = (gameTime * 0.2) % gs;
  for (let x = 0; x < bgCvs.width; x += gs) {
    bgCtx.beginPath(); bgCtx.moveTo(x, 0); bgCtx.lineTo(x, bgCvs.height); bgCtx.stroke();
  }
  for (let y = -gs + offsetY; y < bgCvs.height + gs; y += gs) {
    bgCtx.beginPath(); bgCtx.moveTo(0, y); bgCtx.lineTo(bgCvs.width, y); bgCtx.stroke();
  }

  // 漂浮粒子
  const acc = theme.accent;
  bgParticles.forEach(p => {
    p.y -= p.speed * (1 + level * 0.15);
    p.x += p.drift + Math.sin(gameTime * 0.01 + p.y * 0.01) * 0.3;
    if (p.y < -10) { p.y = bgCvs.height + 10; p.x = Math.random() * bgCvs.width; }
    if (p.x < -10) p.x = bgCvs.width + 10;
    if (p.x > bgCvs.width + 10) p.x = -10;

    bgCtx.globalAlpha = p.alpha * (0.5 + 0.5 * Math.sin(gameTime * 0.03 + p.x));
    bgCtx.fillStyle = acc;
    bgCtx.shadowColor = acc;
    bgCtx.shadowBlur = 6;
    bgCtx.beginPath();
    bgCtx.arc(p.x, p.y, p.size * (1 + level * 0.05), 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.shadowBlur = 0;
  });
  bgCtx.globalAlpha = 1;

  // 高等级：侧边能量线
  if (level >= 5) {
    const intensity = Math.min(1, (level - 4) * 0.15);
    const lineCount = Math.min(8, Math.floor(level / 2));
    for (let i = 0; i < lineCount; i++) {
      const yy = ((gameTime * (1 + i * 0.5) * 0.5) % (bgCvs.height + 200)) - 100;
      bgCtx.globalAlpha = intensity * 0.3 * (0.5 + 0.5 * Math.sin(gameTime * 0.05 + i));
      bgCtx.strokeStyle = acc;
      bgCtx.shadowColor = acc;
      bgCtx.shadowBlur = 15;
      bgCtx.lineWidth = 1 + Math.random();
      bgCtx.beginPath();
      bgCtx.moveTo(0, yy);
      bgCtx.bezierCurveTo(bgCvs.width * 0.3, yy + Math.sin(gameTime * 0.02 + i) * 40,
                           bgCvs.width * 0.7, yy - Math.sin(gameTime * 0.03 + i) * 30,
                           bgCvs.width, yy);
      bgCtx.stroke();
      bgCtx.shadowBlur = 0;
    }
    bgCtx.globalAlpha = 1;
  }
}

// ====== 方块绘制 ======
function drawBlock(c, x, y, color, sz, ghost, isCurrent, pieceType) {
  const px = x * sz, py = y * sz, pad = 1;
  const level = state.level;
  const gameTime = state.gameTime;
  const theme = state.theme;

  if (ghost) {
    c.strokeStyle = color; c.globalAlpha = 0.25; c.lineWidth = 1;
    c.setLineDash([3, 3]);
    c.strokeRect(px + pad, py + pad, sz - pad * 2, sz - pad * 2);
    c.setLineDash([]); c.globalAlpha = 1; return;
  }

  // 渐变填充
  const grad = BLOCK_GRADIENTS[pieceType];
  if (grad) {
    const bg = c.createLinearGradient(px, py, px + sz, py + sz);
    bg.addColorStop(0, grad[0]); bg.addColorStop(1, grad[1]);
    c.fillStyle = bg;
  } else {
    c.fillStyle = color;
  }
  c.globalAlpha = 0.88; c.fillRect(px + pad, py + pad, sz - pad * 2, sz - pad * 2);

  // 高光层
  const g = c.createLinearGradient(px, py, px, py + sz);
  g.addColorStop(0, 'rgba(255,255,255,0.25)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  c.fillStyle = g; c.fillRect(px + pad, py + pad, sz - pad * 2, sz - pad * 2);

  // 四角光弧
  const arcR = 4;
  const arcA = 0.3 + level * 0.03;
  c.globalAlpha = arcA;
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.2;
  c.shadowColor = color;
  c.shadowBlur = 8;
  c.beginPath(); c.arc(px + pad + arcR, py + pad + arcR, arcR, Math.PI, Math.PI * 1.5); c.stroke();
  c.beginPath(); c.arc(px + sz - pad - arcR, py + pad + arcR, arcR, Math.PI * 1.5, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(px + sz - pad - arcR, py + sz - pad - arcR, arcR, 0, Math.PI * 0.5); c.stroke();
  c.beginPath(); c.arc(px + pad + arcR, py + sz - pad - arcR, arcR, Math.PI * 0.5, Math.PI); c.stroke();
  c.shadowBlur = 0;

  // 等级越高边框光越强
  const glowStr = 6 + level * 1.5;
  c.globalAlpha = 0.4 + level * 0.02; c.strokeStyle = color; c.shadowColor = color;
  c.shadowBlur = glowStr; c.lineWidth = 1;
  c.strokeRect(px + pad + 1, py + pad + 1, sz - pad * 2 - 2, sz - pad * 2 - 2);

  // 等级 6+：电路纹理
  if (level >= 6) {
    c.globalAlpha = 0.12 + level * 0.008;
    c.strokeStyle = theme.accent;
    c.lineWidth = 0.6;
    const midY = py + sz * 0.5;
    c.beginPath();
    c.moveTo(px + pad + 3, midY);
    c.lineTo(px + sz * 0.35, midY);
    c.lineTo(px + sz * 0.4, midY - 3);
    c.lineTo(px + sz * 0.6, midY - 3);
    c.lineTo(px + sz * 0.65, midY);
    c.lineTo(px + sz - pad - 3, midY);
    c.stroke();
    c.fillStyle = theme.accent;
    c.fillRect(px + sz * 0.3, py + sz * 0.3, 1.5, 1.5);
    c.fillRect(px + sz * 0.7, py + sz * 0.7, 1.5, 1.5);
  }

  // 等级 4+：方块呼吸脉冲
  if (level >= 4) {
    const pulse = Math.sin(gameTime * 0.06 + x * 0.5 + y * 0.3) * 0.08;
    c.globalAlpha = pulse > 0 ? pulse : 0;
    c.fillStyle = theme.accent;
    c.fillRect(px + pad, py + pad, sz - pad * 2, sz - pad * 2);
  }

  // 当前方块额外光晕
  if (isCurrent) {
    c.globalAlpha = 0.15 + 0.08 * Math.sin(gameTime * 0.1);
    c.shadowColor = color;
    c.shadowBlur = 20;
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.strokeRect(px, py, sz, sz);
    c.shadowBlur = 0;
  }

  c.shadowBlur = 0; c.globalAlpha = 1;
}

// ====== 主画板绘制 ======
export function drawBoard() {
  const dom = getDOM();
  const ctx = dom.ctx;
  const board = getBoardData();
  const cur = getCur();
  const theme = state.theme;
  const level = state.level;
  const gameTime = state.gameTime;
  let shake_ = getShake();
  let screenFlash_ = getScreenFlash();
  const flashSet = getFlashSet();
  const flashT_ = getFlashT();
  const flashStart_ = getFlashStart();
  const particles_ = getParticles();
  const shockwaves_ = getShockwaves();
  const beams_ = getBeams();
  const texts_ = getTexts();

  ctx.save();
  if (shake_ > 0) {
    ctx.translate((Math.random() - 0.5) * shake_, (Math.random() - 0.5) * shake_);
    shake_ *= 0.84; if (shake_ < 0.3) shake_ = 0;
    setShake(shake_);
  }

  // 运动拖尾
  const trailAlpha = Math.max(0.6, 0.85 - level * 0.018);
  ctx.fillStyle = `rgba(${theme.bg[0]},${theme.bg[1]},${theme.bg[2]},${trailAlpha})`;
  ctx.fillRect(-5, -5, CW + 10, CH + 10);

  // 网格
  const gridA = 0.03 + level * 0.005;
  ctx.strokeStyle = `rgba(${hexToRgb(theme.accent)},${gridA})`;
  ctx.lineWidth = 0.5;
  for (let col = 0; col <= COLS; col++) { ctx.beginPath(); ctx.moveTo(col * BS, 0); ctx.lineTo(col * BS, CH); ctx.stroke(); }
  for (let r = 0; r <= ROWS; r++) { ctx.beginPath(); ctx.moveTo(0, r * BS); ctx.lineTo(CW, r * BS); ctx.stroke(); }

  // 高等级：底部能量条
  if (level >= 7) {
    const barH = 3;
    const barAlpha = 0.15 + 0.05 * Math.sin(gameTime * 0.04);
    ctx.globalAlpha = barAlpha;
    const barGrad = ctx.createLinearGradient(0, CH - barH, CW, CH - barH);
    barGrad.addColorStop(0, 'transparent');
    barGrad.addColorStop(0.3, theme.accent);
    barGrad.addColorStop(0.7, theme.accent);
    barGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = barGrad;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 15;
    ctx.fillRect(0, CH - barH, CW, barH);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // 固定方块
  for (let r = 0; r < ROWS; r++) {
    if (!board[r]) continue;
    for (let c = 0; c < COLS; c++) {
      if (!board[r][c]) continue;
      if (flashSet.has(r) && flashT_ > 0) {
        const prog = 1 - (flashT_ / flashStart_);
        const scanX = prog * (CW + BS * 3) - BS;
        const cellX = c * BS + BS / 2;
        const dist = Math.abs(cellX - scanX);
        const w = BS * 3.5;
        const pulse = Math.pow(Math.cos(flashT_ * 0.35), 2) * 0.5 + 0.5;
        if (dist < w) {
          const intensity = (1 - dist / w) * pulse;
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.3 + intensity * 0.7;
          ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 35 * intensity;
          ctx.fillRect(c * BS, r * BS, BS, BS);
          ctx.globalAlpha = intensity * 0.4; ctx.fillStyle = theme.accent;
          ctx.fillRect(c * BS, r * BS, BS, BS);
          ctx.shadowBlur = 0; ctx.globalAlpha = 1; continue;
        }
        drawBlock(ctx, c, r, board[r][c], BS, false, false, null);
        ctx.fillStyle = board[r][c]; ctx.globalAlpha = pulse * 0.12;
        ctx.fillRect(c * BS, r * BS, BS, BS); ctx.globalAlpha = 1; continue;
      }
      drawBlock(ctx, c, r, board[r][c], BS, false, false, null);
    }
  }

  // 当前方块
  if (cur) {
    const gy = getGhostY();
    if (gy !== cur.y) {
      cur.blocks.forEach(([bx, by]) => drawBlock(ctx, cur.x + bx, gy + by, cur.color, BS, true, false, cur.type));
    }

    // Lock Delay 闪烁效果
    let lockFlash = 1;
    if (isOnGround() && getLockTimer() > 0) {
      const elapsed = performance.now() - getLockTimer();
      const progress = Math.min(1, elapsed / LOCK_DELAY);
      lockFlash = 0.6 + 0.4 * Math.sin(progress * Math.PI * 6);
    }

    cur.blocks.forEach(([bx, by]) => {
      if (cur.y + by >= 0) {
        ctx.globalAlpha = lockFlash;
        drawBlock(ctx, cur.x + bx, cur.y + by, cur.color, BS, false, true, cur.type);
        ctx.globalAlpha = 1;
      }
    });
  }

  decFlashT();

  // 粒子（swap-and-pop 删除法，避免 splice O(n) 性能问题）
  for (let i = particles_.length - 1; i >= 0; i--) {
    if (!particles_[i].update()) {
      particles_[i] = particles_[particles_.length - 1];
      particles_.pop();
    } else {
      particles_[i].draw(ctx);
    }
  }
  for (let i = shockwaves_.length - 1; i >= 0; i--) {
    if (!shockwaves_[i].update()) {
      shockwaves_[i] = shockwaves_[shockwaves_.length - 1];
      shockwaves_.pop();
    } else {
      shockwaves_[i].draw(ctx);
    }
  }
  for (let i = beams_.length - 1; i >= 0; i--) {
    if (!beams_[i].update()) {
      beams_[i] = beams_[beams_.length - 1];
      beams_.pop();
    } else {
      beams_[i].draw(ctx);
    }
  }
  for (let i = texts_.length - 1; i >= 0; i--) {
    if (!texts_[i].update()) {
      texts_[i] = texts_[texts_.length - 1];
      texts_.pop();
    } else {
      texts_[i].draw(ctx);
    }
  }

  // 全屏闪
  if (screenFlash_ > 0) {
    ctx.fillStyle = '#fff'; ctx.globalAlpha = screenFlash_;
    ctx.fillRect(-5, -5, CW + 10, CH + 10); ctx.globalAlpha = 1;
    screenFlash_ *= 0.85; if (screenFlash_ < 0.01) screenFlash_ = 0;
    setScreenFlash(screenFlash_);
  }

  // 高等级：边框能量脉冲
  if (level >= 3) {
    const pulseA = 0.1 + level * 0.02 + Math.sin(gameTime * 0.05) * 0.05;
    ctx.globalAlpha = pulseA;
    ctx.strokeStyle = theme.accent;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 15 + level * 2;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, CW, CH);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
