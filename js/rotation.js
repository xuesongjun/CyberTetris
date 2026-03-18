'use strict';

import { COLS, ROWS, SRS_BLOCKS, SRS_KICK_JLSTZ, SRS_KICK_I } from './constants.js';
import { isValid, getBoard } from './board.js';

// ====== SRS 旋转系统 ======

/**
 * SRS 旋转（替代旧版简易旋转）
 * @param {object} p 方块对象
 * @param {number} dir 方向：1=顺时针, -1=逆时针
 * @returns {{ success: boolean, kickIndex: number }}
 */
export function rotateSRS(p, dir) {
  if (p.type === 'O') return { success: false, kickIndex: 0 };

  const fromRot = p.rot;
  const toRot = (fromRot + (dir > 0 ? 1 : 3)) % 4;
  const newBlocks = SRS_BLOCKS[p.type][toRot].map(b => [...b]);

  // 选择 kick table
  const table = p.type === 'I' ? SRS_KICK_I : SRS_KICK_JLSTZ;
  const key = `${fromRot}>${toRot}`;
  const kicks = table[key];

  for (let i = 0; i < kicks.length; i++) {
    const [dx, dy] = kicks[i];
    if (isValid(p, dx, dy, newBlocks)) {
      p.blocks = newBlocks;
      p.x += dx;
      p.y += dy;
      p.rot = toRot;
      return { success: true, kickIndex: i };
    }
  }
  return { success: false, kickIndex: 0 };
}

// ====== T-Spin 检测（完整 Guideline） ======

/**
 * 检测 T-Spin 类型
 * @param {object} p 方块对象（必须是 T 型且刚完成旋转）
 * @param {number} kickIndex 旋转使用的 kick 偏移索引
 * @param {string} lastAction 最后操作类型
 * @returns {'none'|'tspin'|'tspin_mini'}
 */
export function detectTSpin(p, kickIndex, lastAction) {
  // 仅 T 型方块、且最后操作是旋转才检测
  if (p.type !== 'T' || lastAction !== 'rotate') return 'none';

  const board = getBoard();

  // T 型方块在 3x3 bounding box 中，中心在 (1,1)
  // 检查四角坐标（相对于方块位置）
  const corners = [
    [p.x, p.y],           // 左上
    [p.x + 2, p.y],       // 右上
    [p.x, p.y + 2],       // 左下
    [p.x + 2, p.y + 2]    // 右下
  ];

  let filledCount = 0;
  corners.forEach(([gx, gy]) => {
    if (gx < 0 || gx >= COLS || gy >= ROWS) {
      filledCount++; // 墙壁/地板算占据
    } else if (gy >= 0 && board[gy] && board[gy][gx]) {
      filledCount++; // 已有方块算占据
    }
  });

  if (filledCount < 3) return 'none';

  // 确定"前方"两角（T 头部朝向的两角）
  const frontCorners = {
    0: [[p.x, p.y], [p.x + 2, p.y]],           // 朝上：左上+右上
    1: [[p.x + 2, p.y], [p.x + 2, p.y + 2]],   // 朝右：右上+右下
    2: [[p.x, p.y + 2], [p.x + 2, p.y + 2]],   // 朝下：左下+右下
    3: [[p.x, p.y], [p.x, p.y + 2]]             // 朝左：左上+左下
  };

  const front = frontCorners[p.rot];
  let frontFilled = 0;
  front.forEach(([gx, gy]) => {
    if (gx < 0 || gx >= COLS || gy >= ROWS) {
      frontFilled++;
    } else if (gy >= 0 && board[gy] && board[gy][gx]) {
      frontFilled++;
    }
  });

  // Full T-Spin：前方两角都被占据，或使用了第 4/5 个 kick 偏移
  if (frontFilled === 2 || kickIndex >= 3) return 'tspin';
  return 'tspin_mini';
}
