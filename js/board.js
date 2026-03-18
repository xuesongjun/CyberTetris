'use strict';

import { COLS, ROWS } from './constants.js';

// ====== 游戏板 ======
let board = [];

export function getBoard() { return board; }

export function initBoard() {
  board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function isValid(p, ox, oy, bl) {
  const b = bl || p.blocks;
  const px = p.x + (ox ?? 0);
  const py = p.y + (oy ?? 0);
  for (const [bx, by] of b) {
    const nx = px + bx, ny = py + by;
    if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
    // ny < 0 时跳过检测：允许方块在视口上方生成和旋转（Guideline 标准行为）
    if (ny >= 0 && board[ny][nx]) return false;
  }
  return true;
}
