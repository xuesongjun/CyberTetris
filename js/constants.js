'use strict';

// ====== 游戏板尺寸 ======
export const COLS = 10;
export const ROWS = 20;
export const BS = 30;           // 方块像素大小
export const CW = COLS * BS;    // 画布宽
export const CH = ROWS * BS;    // 画布高
export const NCS = 120;         // Next/Hold 预览画布尺寸
export const NBS = 22;          // 预览方块大小

// ====== 下落速度 ======
export const BASE_DROP = 800;
export const DROP_STEP = 50;
export const MIN_DROP = 100;

// ====== 等级 ======
export const LINES_PER_LV = 10;
export const MAX_LV = 15;

// ====== 消除动画 ======
export const FLASH_DUR = 20;
export const CLEAR_MS = 320;

// ====== 计分 ======
export const SOFT_SC = 1;
export const HARD_SC = 2;
export const COMBO_BASE = 50;
export const LINE_SC = [0, 100, 300, 500, 800];

// ====== T-Spin 计分 ======
// T-Spin 0行/Single/Double/Triple
export const TSPIN_SC = [400, 800, 1200, 1600];
// T-Spin Mini 0行/Single/Double
export const TSPIN_MINI_SC = [100, 200, 400];

// ====== 粒子上限 ======
export const MAX_P = 1000;
export const BG_PARTICLE_COUNT = 60;  // 背景漂浮粒子数量

// ====== Lock Delay ======
export const LOCK_DELAY = 500;       // 触底后锁定延迟 (ms)
export const MAX_LOCK_RESETS = 15;   // 最多重置次数

// ====== 方块颜色 ======
export const COLORS = {
  I: '#00f0ff', O: '#f0e000', T: '#a020f0',
  S: '#00f060', Z: '#f02040', J: '#2060f0', L: '#f08020'
};

// ====== 方块渐变色系（每种方块双色渐变） ======
export const BLOCK_GRADIENTS = {
  I: ['#00f0ff', '#0080c0'],
  O: ['#f0e000', '#c0a000'],
  T: ['#c040ff', '#7010b0'],
  S: ['#00ff80', '#00a050'],
  Z: ['#ff3060', '#c01030'],
  J: ['#4080ff', '#2040c0'],
  L: ['#ff9030', '#c06010']
};

// ====== 方块专属音色映射（载波频率 / 调制比 / 调制深度 / 波形） ======
export const PIECE_AUDIO_MAP = {
  I: { freq: 523, modRatio: 2.0, modDepth: 120, type: 'sine'     },
  O: { freq: 440, modRatio: 1.0, modDepth:  60, type: 'sine'     },
  T: { freq: 392, modRatio: 1.5, modDepth: 200, type: 'triangle' },
  S: { freq: 349, modRatio: 3.0, modDepth: 150, type: 'sine'     },
  Z: { freq: 330, modRatio: 2.5, modDepth: 180, type: 'sawtooth' },
  J: { freq: 294, modRatio: 1.8, modDepth: 100, type: 'square'   },
  L: { freq: 262, modRatio: 2.2, modDepth:  90, type: 'triangle' }
};

// ====== 方块类型键列表 ======
export const SKEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// ====== SRS 旋转状态（每种方块 4 个旋转状态的 blocks 坐标） ======
// rot: 0=初始, 1=顺时针90°, 2=180°, 3=逆时针90°
export const SRS_BLOCKS = {
  I: [
    [[0,1],[1,1],[2,1],[3,1]],   // 0: 横
    [[2,0],[2,1],[2,2],[2,3]],   // 1: 竖
    [[0,2],[1,2],[2,2],[3,2]],   // 2: 横（下移）
    [[1,0],[1,1],[1,2],[1,3]]    // 3: 竖（左移）
  ],
  O: [
    [[0,0],[1,0],[0,1],[1,1]],
    [[0,0],[1,0],[0,1],[1,1]],
    [[0,0],[1,0],[0,1],[1,1]],
    [[0,0],[1,0],[0,1],[1,1]]
  ],
  T: [
    [[1,0],[0,1],[1,1],[2,1]],   // 0: T朝上
    [[1,0],[1,1],[2,1],[1,2]],   // 1: T朝右
    [[0,1],[1,1],[2,1],[1,2]],   // 2: T朝下
    [[1,0],[0,1],[1,1],[1,2]]    // 3: T朝左
  ],
  S: [
    [[1,0],[2,0],[0,1],[1,1]],
    [[1,0],[1,1],[2,1],[2,2]],
    [[1,1],[2,1],[0,2],[1,2]],
    [[0,0],[0,1],[1,1],[1,2]]
  ],
  Z: [
    [[0,0],[1,0],[1,1],[2,1]],
    [[2,0],[1,1],[2,1],[1,2]],
    [[0,1],[1,1],[1,2],[2,2]],
    [[1,0],[0,1],[1,1],[0,2]]
  ],
  J: [
    [[0,0],[0,1],[1,1],[2,1]],
    [[1,0],[2,0],[1,1],[1,2]],
    [[0,1],[1,1],[2,1],[2,2]],
    [[1,0],[1,1],[0,2],[1,2]]
  ],
  L: [
    [[2,0],[0,1],[1,1],[2,1]],
    [[1,0],[1,1],[1,2],[2,2]],
    [[0,1],[1,1],[2,1],[0,2]],
    [[0,0],[1,0],[1,1],[1,2]]
  ]
};

// ====== SHAPES 兼容层（颜色映射） ======
export const SHAPES = {};
for (const k of SKEYS) {
  SHAPES[k] = {
    blocks: SRS_BLOCKS[k][0].map(b => [...b]),
    color: COLORS[k]
  };
}

// ====== SRS Wall Kick 数据（标准 Guideline） ======
// 注意：y 轴正方向朝下，SRS 标准中 +y 对应代码中 -y，数据已做取反处理

// 通用 Kick Table（T/S/Z/J/L）
export const SRS_KICK_JLSTZ = {
  '0>1': [[ 0, 0], [-1, 0], [-1,-1], [ 0, 2], [-1, 2]],
  '1>0': [[ 0, 0], [ 1, 0], [ 1, 1], [ 0,-2], [ 1,-2]],
  '1>2': [[ 0, 0], [ 1, 0], [ 1, 1], [ 0,-2], [ 1,-2]],
  '2>1': [[ 0, 0], [-1, 0], [-1,-1], [ 0, 2], [-1, 2]],
  '2>3': [[ 0, 0], [ 1, 0], [ 1,-1], [ 0, 2], [ 1, 2]],
  '3>2': [[ 0, 0], [-1, 0], [-1, 1], [ 0,-2], [-1,-2]],
  '3>0': [[ 0, 0], [-1, 0], [-1, 1], [ 0,-2], [-1,-2]],
  '0>3': [[ 0, 0], [ 1, 0], [ 1,-1], [ 0, 2], [ 1, 2]]
};

// I 型专用 Kick Table
export const SRS_KICK_I = {
  '0>1': [[ 0, 0], [-2, 0], [ 1, 0], [-2, 1], [ 1,-2]],
  '1>0': [[ 0, 0], [ 2, 0], [-1, 0], [ 2,-1], [-1, 2]],
  '1>2': [[ 0, 0], [-1, 0], [ 2, 0], [-1,-2], [ 2, 1]],
  '2>1': [[ 0, 0], [ 1, 0], [-2, 0], [ 1, 2], [-2,-1]],
  '2>3': [[ 0, 0], [ 2, 0], [-1, 0], [ 2,-1], [-1, 2]],
  '3>2': [[ 0, 0], [-2, 0], [ 1, 0], [-2, 1], [ 1,-2]],
  '3>0': [[ 0, 0], [ 1, 0], [-2, 0], [ 1, 2], [-2,-1]],
  '0>3': [[ 0, 0], [-1, 0], [ 2, 0], [-1,-2], [ 2, 1]]
};

// ====== T-Spin 显示文字 ======
export const TSPIN_LABELS = {
  tspin:      { 0: 'T-SPIN', 1: 'T-SPIN SINGLE', 2: 'T-SPIN DOUBLE', 3: 'T-SPIN TRIPLE' },
  tspin_mini: { 0: 'T-SPIN MINI', 1: 'T-SPIN MINI S', 2: 'T-SPIN MINI D' }
};
