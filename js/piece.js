'use strict';

import { COLS, COLORS, SKEYS, SRS_BLOCKS } from './constants.js';

// ====== 7-bag 随机算法 ======
let bag = [];

export function resetBag() { bag = []; }

export function mkPiece(k) {
  // SRS 标准 spawn 位置：I 型 4 列宽需要额外左移 1 格居中
  const spawnX = k === 'I' ? Math.floor(COLS / 2) - 2 : Math.floor(COLS / 2) - 1;
  return {
    blocks: SRS_BLOCKS[k][0].map(b => [...b]),
    color: COLORS[k],
    x: spawnX,
    y: 0,
    type: k,
    rot: 0  // SRS 旋转状态 0-3
  };
}

export function rndPiece() {
  if (!bag.length) {
    bag = [...SKEYS];
    // Fisher-Yates 洗牌
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return mkPiece(bag.pop());
}
