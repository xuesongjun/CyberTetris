# 俄罗斯方块 // CYBER EDITION

## 项目简介
科技风格俄罗斯方块小游戏，符合现代俄罗斯方块标准（Guideline），支持 ES Modules 模块化 + pywebview 桌面包装。

## 技术栈
- HTML + CSS + Canvas + ES Modules（原生 JavaScript）
- pywebview 桌面启动器（可选）
- 无前端框架、无构建工具

## 目录结构
```
test_demo/
├── tetris.html         # 旧版单文件游戏（保留）
├── CyberTetris/        # 模块化重构版
│   ├── index.html      # 入口 HTML
│   ├── main.py         # pywebview 桌面启动器
│   ├── requirements.txt
│   └── js/
│       ├── main.js     # 入口模块
│       ├── constants.js# 常量 + SRS Kick Table
│       ├── state.js    # 共享游戏状态
│       ├── board.js    # 游戏板逻辑
│       ├── piece.js    # 方块定义 + 7-bag
│       ├── rotation.js # SRS 旋转 + T-Spin 检测
│       ├── scoring.js  # 计分 + Back-to-Back
│       ├── game.js     # 游戏主循环 + Hold + Lock Delay
│       ├── renderer.js # Canvas 绘制
│       ├── particles.js# 粒子系统
│       ├── audio.js    # Web Audio 音效
│       ├── themes.js   # 15 级主题
│       ├── ui.js       # DOM UI（未拆分，集成在 game.js）
│       ├── input.js    # 键盘输入
│       └── debug.js    # 调试面板（集成在 game.js）
├── research.md
├── plan.md
└── CLAUDE.md
```

## 常用命令
- 浏览器运行：用 Live Server 打开 `CyberTetris/index.html`（需要 HTTP 服务器，ES Modules 不支持 file:// 协议）
- 桌面运行：`cd CyberTetris && pip install -r requirements.txt && python main.py`
- 旧版单文件：直接打开 `tetris.html`

## 代码风格
- 所有关键参数定义为命名常量（禁止幻数）
- 中文注释标注复杂逻辑
- `'use strict'` 严格模式

## 开发进度

### 已完成功能
- [x] 7 种经典方块（I/O/T/S/Z/J/L）+ 7-bag 随机算法
- [x] SRS 旋转系统（Super Rotation System，标准 Wall Kick Table）
- [x] 逆时针旋转（Z / Ctrl 键）
- [x] T-Spin 检测（Full / Mini / Back-to-Back 1.5x 加成）
- [x] Hold 系统（C / Shift 键暂存方块，每次锁定后重置）
- [x] Lock Delay 软硬着陆（触底 500ms 延迟，移动/旋转重置，最多 15 次）
- [x] DAS/ARR 长按连续移动（DAS=170ms, ARR=50ms）
- [x] ←→↓ 移动 / 软降 / 空格硬降
- [x] Ghost 投影（虚线样式）
- [x] 满行消除 + 计分 + Combo 连击
- [x] 等级系统（每 10 行升级，下落加速）
- [x] P 键暂停（含覆盖层提示）
- [x] 消除闪烁（横向扫光 + 脉冲衰减）
- [x] 粒子系统（explode/spark/trail/wave/glow/ember/ring/lightning/streak/hexagon）
- [x] 冲击波（Shockwave）扩散圆环
- [x] 消除文字特效（SINGLE/DOUBLE/TRIPLE/TETRIS! 弹性缩放）
- [x] 全屏白闪（TETRIS / 多行消除）
- [x] 屏幕震动
- [x] spark 火花连线拖尾 + explode 旋转方块碎片
- [x] 半透明清屏运动拖尾效果
- [x] 15 级主题色系（每级独立命名 + 专属配色）
- [x] 全屏背景粒子场 + 流动网格
- [x] 等级驱动视觉递增（呼吸脉冲/能量曲线/流光/六边形/边框脉冲等）
- [x] 升级庆典（爆炸 + 冲击波 + 白闪 + 横幅）
- [x] 升级时面板主题色实时切换
- [x] gameLoop 守卫（cancelAnimationFrame 防重复）
- [x] Combo timer 防泄漏（clearTimeout）
- [x] 粒子上限（MAX_P = 1000）
- [x] 消除行 splice 索引修复（从大到小排序 + 分离 unshift）
- [x] clearPending 锁防止消除动画期间误操作
- [x] Web Audio API 音效系统（FM 合成 + 滤波器扫频 + 合成混响 + 动态压缩 + 随机化）
- [x] 粒子特效专属音效（粒子爆发/电弧/光环/冲击波 4 种）
- [x] 音效等级驱动（音高/滤波截止随等级递增）
- [x] 管理员调试模式（`~` 键开关，指定等级 1-15 验证视觉特效）
- [x] DOM 等级进度条（从 Canvas 移至左侧面板，横向渐变 + 主题色联动）

- [x] 共享 Reverb Bus（避免 ConvolverNode 重复创建）
- [x] 粒子数组 swap-and-pop 删除优化（O(1) 替代 splice O(n)）
- [x] 游戏循环 try-catch 防护（异常不中断 requestAnimationFrame）
- [x] pywebview 内置 HTTP 服务器（解决 file:// 协议 ES Module 限制）

### 已知问题
- game.js 过度膨胀（688 行），drawNext/drawHold/updateUI/updatePanelTheme 待拆分到独立 ui.js 模块
- 消除动画 320ms 期间新方块已 spawn 但无法操作（体验上有微小卡顿）

### 2026-03-16 进度记录

#### 本次完成
- 从零开发俄罗斯方块游戏，完成研究→规划→执行全流程
- 修复消除行 `splice` + `unshift` 交替执行导致多行消除时删错行的 bug（`tetris.html` clearLines 函数）
- 修复 `gameLoop` 重复启动风险（新增 `animFrameId` + `cancelAnimationFrame` 守卫）
- 修复 Combo 提示 `setTimeout` 泄漏（新增 `comboTimer` + `clearTimeout` 管理）
- `flashRows` 从 Array 改为 Set（`includes` → `has`，O(1) 查找）
- `isValid` 中 `||` 改为 `??`（语义修正）
- `randomPiece` 改用 7-bag Fisher-Yates 洗牌算法
- 粒子系统大幅增强：新增 ring/lightning/ember/streak/hexagon 五种粒子类型
- 新增 Shockwave 冲击波系统
- 新增横向扫光替代原始闪烁
- 新增 TETRIS 全屏白闪 + 三重冲击波
- 新增文字特效弹性缩放 + 发光脉冲
- 全面重写为等级驱动视觉系统：15 级独立主题、背景粒子场、能量曲线、方块呼吸脉冲、边框能量脉冲、升级庆典

#### 关键变更
| 文件 | 变更类型 | 说明 |
|------|---------|------|
| `tetris.html` | 新功能 | 从零创建完整俄罗斯方块游戏 |
| `tetris.html` | Bug 修复 | 消除行 splice+unshift 索引错位 |
| `tetris.html` | Bug 修复 | gameLoop 重复启动 / Combo timer 泄漏 |
| `tetris.html` | 重构 | 等级驱动视觉系统全面重写，15 级主题色系 |
| `tetris.html` | 新功能 | 10 种粒子类型 + 冲击波 + 背景粒子场 |
| `research.md` | 新文件 | 研究阶段文档 |
| `plan.md` | 新文件 | 规划阶段文档 |

#### 断点 / 待续
- 游戏核心功能已全部完成
- 新增 Web Audio API 音效系统：FM 调频合成 + 滤波器扫频 + 合成混响 + 动态压缩，19 种场景音效
- 新增粒子特效专属音效：粒子爆发/电弧闪电/光环扩散/冲击波 4 种
- 音效随机化：rnd() 每次微调频率/时长/滤波参数
- 音效等级驱动：lvPitch()/lvFilter() 音高和滤波截止频率随等级递增
- 如需后续扩展可考虑：Hold 功能、排行榜、移动端触控适配、背景音乐
- 无未完成任务

#### 运行命令 / 备忘
- 无新增，浏览器直接打开 `tetris.html` 即可

### 2026-03-17 进度记录

#### 本次完成
- 新增管理员调试模式：按 `~` 键弹出调试面板，可指定等级 1-15 并一键应用
  - `setLevel(n)` 封装等级切换逻辑（theme/dropInt/庆典/音效/横幅）
  - 开始界面和游戏中均可使用
- 等级进度条从 Canvas 内左侧竖条迁移至 DOM 左侧面板"等级"下方横条
  - CSS transition 平滑动画，渐变色+发光跟随主题色
  - 删除 `drawBoard()` 中约 47 行 Canvas 绘制代码

#### 关键变更
| 文件 | 变更类型 | 说明 |
|------|---------|------|
| `tetris.html` | 新功能 | 管理员调试面板（HTML/CSS/JS） |
| `tetris.html` | 新功能 | `setLevel()` 等级切换函数 |
| `tetris.html` | 重构 | 等级进度条从 Canvas 迁移至 DOM |
| `tetris.html` | 删除 | Canvas 内竖向进度条绘制代码 |

#### 断点 / 待续
- 调试模式和进度条功能已完成
- 如需后续扩展可考虑：Hold 功能、排行榜、移动端触控适配、背景音乐
- 无未完成任务

#### 运行命令 / 备忘
- 无新增，浏览器直接打开 `tetris.html` 即可

### 2026-03-17 进度记录（模块化重构）

#### 本次完成
- 架构重构：单文件 `tetris.html` → ES Modules 模块化（14 个 JS 文件）
- 新增 pywebview 桌面启动器（`main.py`）
- 新增 Hold 系统：C / Shift 键暂存/换出方块，锁定后重置
- 新增 SRS 旋转系统：标准 Super Rotation System 替换旧版简易旋转
  - I 型专用 Kick Table + JLSTZ 通用 Kick Table
  - 顺时针（↑ / X）+ 逆时针（Z / Ctrl）旋转
- 新增 T-Spin 检测：完整 Guideline 规则
  - T-Spin Full / Mini 区分（三角检测 + kick index 判定）
  - T-Spin 专属得分表（0/Single/Double/Triple）
  - Back-to-Back 连续加成（1.5x）
  - T-Spin 专属音效和文字特效
- 新增 Lock Delay 软硬着陆系统
  - 触底 500ms 延迟锁定
  - 移动/旋转重置计时器（最多 15 次）
  - 到达更低 Y 重置计数器
  - 软降不重置 lock delay
  - 硬降立即锁定
  - 触底闪烁视觉提示
- 新增 Hold 面板（左侧面板顶部，holdUsed 时半透明）
- 操作说明更新（逆时针旋转 / Hold / 调试面板按键）
- 新增音效：hold / tSpin / tSpinMini / backToBack / rotateCCW

#### 关键变更
| 文件 | 变更类型 | 说明 |
|------|---------|------|
| `CyberTetris/` | 新目录 | 模块化重构版完整项目 |
| `CyberTetris/index.html` | 新文件 | 入口 HTML + CSS + Hold 面板 |
| `CyberTetris/main.py` | 新文件 | pywebview 桌面启动器 |
| `CyberTetris/js/constants.js` | 新文件 | 常量 + SRS Kick Table + SRS_BLOCKS |
| `CyberTetris/js/state.js` | 新文件 | 共享游戏状态（打破循环依赖） |
| `CyberTetris/js/game.js` | 新文件 | 游戏主循环 + Hold + Lock Delay |
| `CyberTetris/js/rotation.js` | 新文件 | SRS 旋转 + T-Spin 检测 |
| `CyberTetris/js/scoring.js` | 新文件 | T-Spin 得分 + Back-to-Back |
| `CyberTetris/js/renderer.js` | 新文件 | Canvas 绘制 + Lock Delay 闪烁 |
| `CyberTetris/js/audio.js` | 新文件 | 音效引擎 + 5 种新音效 |
| `CyberTetris/js/input.js` | 新文件 | 键盘输入（含逆时针/Hold） |
| `CyberTetris/js/particles.js` | 新文件 | 粒子系统 |
| `CyberTetris/js/themes.js` | 新文件 | 15 级主题定义 |
| `CyberTetris/js/piece.js` | 新文件 | 方块定义 + 7-bag |
| `CyberTetris/js/board.js` | 新文件 | 游戏板逻辑 |
| `CyberTetris/js/main.js` | 新文件 | 入口模块 |

#### 断点 / 待续
- 模块化重构 + 新功能全部完成
- 如需后续扩展可考虑：排行榜、移动端触控适配、背景音乐、180° 旋转
- 无未完成任务

#### 运行命令 / 备忘
- Live Server 打开 `CyberTetris/index.html`（ES Modules 需要 HTTP 服务器）
- 或 `cd CyberTetris && python main.py`（需安装 pywebview）

### 2026-03-18 进度记录（代码审查 + 全量修复）

#### 本次完成
- 全面代码审查：14 个 JS 文件 + HTML + Python，发现 3 个高危 + 5 个中危 + 7 个低危问题
- **HIGH-1**: 修复 AudioNode 泄漏 — 移除 `SFX.rotate()` 和 `SFX.hardDrop()` 中 2 处无效 `createDelay()` 调用（`audio.js:217,242`）
- **HIGH-2**: 修复 ConvolverNode 重复创建 — `getRevSend()` 改为共享单一 `sharedRevConv`，每次仅创建轻量 `GainNode`（`audio.js:44-52`）
- **HIGH-3**: 粒子删除性能优化 — 4 个数组的 `splice(i,1)` 全部改为 swap-and-pop O(1) 删除（`renderer.js:291-306`）
- **MED-1**: 满级时进度条固定 100% — `state.level >= MAX_LV ? 1 : ...`（`game.js:561`）
- **MED-2**: `LINE_SC[0]=0` 短路修复 — `||` 改为 `??`（`scoring.js:29`）
- **MED-3**: 实现 DAS/ARR 长按连续移动 — DAS=170ms 首次延迟 + ARR=50ms 后续重复 + keyup 松键停止 + blur 清理（`input.js` 全文重写）
- **MED-4**: `Particle` 构造函数添加 `default` 分支 — 未知类型安全初始化，快速衰减（`particles.js:142`）
- **LOW**: `hexToRgb` 防御性检查、背景粒子数提取为 `BG_PARTICLE_COUNT` 常量、`minY` 死代码移除、网格循环变量 `c→col`、`board.js` 中 `ny<0` 添加注释、I 型方块 spawn x 位置修正、游戏循环 try-catch 防护、`main.py` 改用内置 HTTP 服务器
- 游戏逻辑专项验证：SRS 旋转/T-Spin 检测/Lock Delay/Back-to-Back 均符合 Guideline 标准

#### 关键变更
| 文件 | 变更类型 | 说明 |
|------|---------|------|
| `CyberTetris/js/audio.js` | Bug 修复 | 共享 Reverb Bus + 移除无效 createDelay |
| `CyberTetris/js/renderer.js` | 性能优化 | 粒子 splice → swap-and-pop O(1) |
| `CyberTetris/js/input.js` | 新功能 | DAS/ARR 长按连续移动（全文重写） |
| `CyberTetris/js/game.js` | Bug 修复 | 满级进度条 + hexToRgb 防御 + 循环 try-catch + 常量提取 |
| `CyberTetris/js/scoring.js` | Bug 修复 | `LINE_SC` `\|\|` 改 `??` |
| `CyberTetris/js/particles.js` | 鲁棒性 | Particle default 分支 + minY 死代码移除 |
| `CyberTetris/js/piece.js` | Bug 修复 | I 型方块 spawn x=3（居中） |
| `CyberTetris/js/board.js` | 注释 | `ny<0` 跳过检测行为说明 |
| `CyberTetris/js/constants.js` | 新增 | `BG_PARTICLE_COUNT` 常量 |
| `CyberTetris/main.py` | Bug 修复 | 内置 HTTP 服务器替代 file:// |

#### 断点 / 待续
- 代码审查修复全部完成
- 已知待优化：game.js 拆分 UI 到独立模块（非紧急）
- 如需后续扩展可考虑：排行榜、移动端触控适配、背景音乐、180° 旋转
- 无未完成任务

#### 运行命令 / 备忘
- 无新增，运行方式同上
