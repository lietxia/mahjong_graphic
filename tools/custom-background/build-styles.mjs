#!/usr/bin/env node
/**
 * 为「自定义牌面背景色」工具构建多风格资源数据（styles-data.js）。
 *
 * 全部由 SVG 生成，不使用 PNG 拼接：
 * - 图案来自 SVG 矢量图/透明/*.svg（把 CSS class 解析成内联 fill，
 *   避免不同牌之间 class 同名导致颜色串色）；
 * - 默认风格的立体外框（深蓝顶边 + 灰框 + 白牌面）用 squircle 视觉圆角 path 绘制；
 * - 竖牌 19x26；横牌把图案旋转 90°，框改为 26x19；杠牌是两张横牌上下叠放；
 * - 牌面 path 带 data-face="1"，运行时只替换它的 fill，外框和图案保持不变。
 *
 * 用法：cd tools/custom-background && node build-styles.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SVG_DIR = path.join(ROOT, 'SVG 矢量图/透明');
const OUT = path.join(ROOT, 'tools/custom-background/styles-data.js');

const FLOWERS = ['chun', 'xia', 'qiu', 'dong', 'mei', 'lan', 'zhu', 'ju'];
const SUITS = ['m', 'p', 's'];

/**
 * squircle 连续圆角（G2 连续）路径生成器。
 *
 * 移植自 figma-squircle (v1.1.0, MIT)：https://www.npmjs.com/package/figma-squircle
 * 普通的 <rect rx ry> 是 G1 圆弧——直线与圆弧相切但曲率从 0 突变到 1/r，
 * 人眼在相切点会感到"突然开始拐弯"的生硬感。squircle（超椭圆）用三次贝塞尔
 * 让曲率从 0 平滑爬升再回落，是 iOS 图标 / Figma Corner Smoothing 的效果。
 *
 * cornerSmoothing 取 0~1；0.6 约为 iOS 图标风格（Apple / Figma 视觉圆角）。
 *
 * 默认风格外框用 0.6：这是"视觉圆角"的关键——曲率从直线平滑爬升再回落，
 * 四角观感饱满连续，正是 iOS 图标那种效果。0.15 只是普通圆弧略带顺滑，
 * 看起来偏"扁、生硬"，不是视觉圆角。
 *
 * 牌面单独用 0.15：牌面是近正方形的大色块，0.6 会把它四角白色区域吃掉
 * 7-10px（左下/右下尤其明显）；0.15 能让白色占据位置贴合原图。
 */
const FRAME_SMOOTHING = 0.6; // 外框：iOS 视觉圆角
const FACE_SMOOTHING = 0.15; // 牌面：保留白色占据位置
const toRad = (d) => d * Math.PI / 180;
const f = (n) => Number(n).toFixed(4);

function cornerParams(radius, smoothing, budget) {
  const r = Math.min(radius, budget);
  let s = Math.min(smoothing, budget / r - 1);
  let p = (1 + s) * r;
  p = Math.min(p, budget);
  const arcMeasure = 90 * (1 - s);
  const arcSectionLength = Math.sin(toRad(arcMeasure / 2)) * r * Math.SQRT2;
  const angleAlpha = (90 - arcMeasure) / 2;
  const p3ToP4 = r * Math.tan(toRad(angleAlpha / 2));
  const angleBeta = 45 * s;
  const c = p3ToP4 * Math.cos(toRad(angleBeta));
  const d = c * Math.tan(toRad(angleBeta));
  const b = (p - arcSectionLength - c - d) / 3;
  const a = 2 * b;
  return { a, b, c, d, p, arcSectionLength, cornerRadius: r };
}

function drawCorners(t) {
  const { a, b, c, d, p, arcSectionLength: as, cornerRadius: r } = t;
  if (!r) return ['l ' + f(p) + ' 0', 'l 0 ' + f(p), 'l ' + f(-p) + ' 0', 'l 0 ' + f(-p)];
  const arc = 'a ' + f(r) + ' ' + f(r) + ' 0 0 1 ';
  return [
    // 右上
    'c ' + f(a) + ' 0 ' + f(a+b) + ' 0 ' + f(a+b+c) + ' ' + f(d) + ' ' +
      arc + f(as) + ' ' + f(as) + ' ' +
      'c ' + f(d) + ' ' + f(c) + ' ' + f(d) + ' ' + f(b+c) + ' ' + f(d) + ' ' + f(a+b+c),
    // 右下
    'c 0 ' + f(a) + ' 0 ' + f(a+b) + ' ' + f(-d) + ' ' + f(a+b+c) + ' ' +
      arc + f(-as) + ' ' + f(as) + ' ' +
      'c ' + f(-c) + ' ' + f(d) + ' ' + f(-(b+c)) + ' ' + f(d) + ' ' + f(-(a+b+c)) + ' ' + f(d),
    // 左下
    'c ' + f(-a) + ' 0 ' + f(-(a+b)) + ' 0 ' + f(-(a+b+c)) + ' ' + f(-d) + ' ' +
      arc + f(-as) + ' ' + f(-as) + ' ' +
      'c ' + f(-d) + ' ' + f(-c) + ' ' + f(-d) + ' ' + f(-(b+c)) + ' ' + f(-d) + ' ' + f(-(a+b+c)),
    // 左上
    'c 0 ' + f(-a) + ' 0 ' + f(-(a+b)) + ' ' + f(d) + ' ' + f(-(a+b+c)) + ' ' +
      arc + f(as) + ' ' + f(-as) + ' ' +
      'c ' + f(c) + ' ' + f(-d) + ' ' + f(b+c) + ' ' + f(-d) + ' ' + f(a+b+c) + ' ' + f(-d),
  ];
}

/** 生成 w×h、圆角 rx/ry（椭圆角）的 squircle path。rx/ry 不同时用 scale 拉伸纵向。 */
function squirclePath(w, h, rx, ry, smoothing) {
  const ky = ry / rx;
  const hh = h / ky;
  const budget = Math.min(w, hh) / 2;
  const t = cornerParams(rx, smoothing, budget);
  const [tr, br, bl, tl] = drawCorners(t);
  const d = 'M ' + f(w - t.p) + ' 0 ' + tr + ' L ' + f(w) + ' ' + f(hh - t.p) + ' ' + br +
    ' L ' + f(t.p) + ' ' + f(hh) + ' ' + bl + ' L 0 ' + f(t.p) + ' ' + tl + ' Z';
  return { d, ky };
}

/** 读取透明 SVG，解析 class 配色，去掉 defs/外壳，只留下图案片段。 */
async function loadPatterns() {
  const files = (await fs.readdir(SVG_DIR)).filter((f) => f.toLowerCase().endsWith('.svg'));
  const patterns = {};
  for (const file of files) {
    const raw = await fs.readFile(path.join(SVG_DIR, file), 'utf8');
    const classFills = {};
    for (const m of raw.matchAll(/\.cls-(\d+)\s*\{[^}]*?fill:\s*(#[0-9a-fA-F]{3,6})\s*;?/gi)) {
      classFills[m[1]] = m[2].toLowerCase();
    }
    let inner = raw
      .replace(/<\?xml[^>]*\?>/gi, '')
      .replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, '')
      .replace(/^[\s\S]*?<svg\b[^>]*>/i, '')
      .replace(/<\/svg>\s*$/i, '');
    inner = inner.replace(/class="cls-(\d+)"/gi, (_, n) => {
      const fill = classFills[n] || '#231815';
      return 'fill="' + fill + '"';
    });
    patterns[path.basename(file, '.svg')] = inner.trim();
  }
  // 日本麻将「白」没有图案；空片段即可，换色后得到带外框的纯色空白牌。
  patterns['5z'] = '';
  return patterns;
}

/**
 * 按原图像素还原的默认风格外框。
 *
 * 中轴实测（272x389 竖牌）：
 *   顶：edge 0-2、navy 4-17、light 18-32、gray 33-35、face 37 起；
 *   底：face 到 380、gray 381-384、edge 385-388。
 * 即每一层都是「上边界错位、下边界都延伸到画布底」的圆角卡片，
 * 由上到下（edge→navy→light→gray→face）依次盖住，露出各自的顶部色带。
 * 之前把所有层的下边界都截到 h-4，导致最外层 edge 底部丢了 4px。
 *
 * 基准圆角半径（squircle 视觉圆角，正圆角 rx=ry）：
 *   原图外框四角横/纵跨度实测几乎相等（竖牌与横牌均是 x@y0≈35、y@x0≈32），
 *   说明它是接近正圆的视觉圆角，而不是被纵向拉伸的椭圆角。
 *   旧版 edge rx=33 ry=42、内缩层 rx=29 ry=36 配合 scale(1,ky) 纵向拉伸 1.27 倍，
 *   看起来就是"扁的、不正的圆角"——已修正为各层 rx=ry 的正 squircle。
 *   edge 最外层 rx=ry=39；navy/light/gray 内缩层 rx=ry=36；牌面 face rx=ry=30。
 *   这三种风格（竖 / 横 / 杠）共用同一套固定半径正圆角，与原图一致。
 */
const FILL = {
  edge: '#646a6c',   // 最外圈深灰描边
  navy: '#182446',   // 顶部深蓝带
  light: '#bcbcbc',  // 深蓝带下方的浅灰高光
  gray: '#aaa9aa',   // 牌面外圈灰框
  face: '#f5f6f7',   // 牌面（运行时被换成用户选的颜色）
};

/**
 * 生成错位叠放的五层 squircle 圆角卡片（视觉圆角 / G2 连续）。
 * 每层 x 内缩、y 从 top 起画到画布底（内缩层底部留 4px），后画的盖住中央，
 * 只在顶部露出一条色带，四角层层同心。
 *
 * 四层外框统一用固定半径的正 squircle（rx=ry），不再按牌形做纵向拉伸：
 * 原图竖牌 / 横牌外框四角的横纵跨度都约 35px，是正圆角；旧版 rx=33 ry=42
 * 配合 scale(1,ky) 会把纵向拉长 1.27 倍，观感是"扁的椭圆角"。
 * rx=ry 时 ky=1，transform 的 scale 退化为恒等，path 即标准正 squircle。
 */
function layeredFrame(w, h) {
  const band = (x, top, rx, ry, fill, bottomInset) => {
    const hReal = h - top - bottomInset;
    const { d, ky } = squirclePath(w - 2 * x, hReal, rx, ry, FRAME_SMOOTHING);
    return '<g transform="translate(' + x + ' ' + top + ') scale(1 ' + f(ky) + ')">' +
      '<path d="' + d + '" fill="' + fill + '"/></g>';
  };
  // 最外层 edge 到画布底，内缩三层底部留 4px，露出 gray(381-384) 与 edge(385-388)。
  // 全部用固定半径正 squircle（rx=ry），与牌形无关。
  // 半径经与原图竖牌左上角轮廓逐点比对拟合：edge 39、内缩层 36、牌面 30。
  return band(0, 0, 39, 39, FILL.edge, 0) +
    band(4, 4, 36, 36, FILL.navy, 4) +
    band(4, 18, 36, 36, FILL.light, 4) +
    band(4, 33, 36, 36, FILL.gray, 4);
}

/** 牌面也用 squircle 视觉圆角；data-face="1" 供运行时换色。smoothing 用 0.15 保白色区域。 */
function facePath(x, y, w, h, rx, ry) {
  const { d, ky } = squirclePath(w, h, rx, ry, FACE_SMOOTHING);
  return '<g transform="translate(' + x + ' ' + y + ') scale(1 ' + f(ky) + ')">' +
    '<path data-face="1" d="' + d + '" fill="' + FILL.face + '"/></g>';
}

/** 竖牌 272x389。 */
function frameVertical() {
  return layeredFrame(272, 389) + facePath(8, 37, 256, 344, 30, 30);
}

/** 横牌 360x301。prefix 保留参数以兼容杠牌调用。 */
function frameHorizontal(prefix) {
  return layeredFrame(360, 301) + facePath(8, 37, 344, 256, 30, 30);
}

const HEAD = '<svg xmlns="http://www.w3.org/2000/svg" ';
// 透明图案的 viewBox 是 19x26；映射到竖牌牌面 256x344。
const V_PATTERN = 'translate(8 37) scale(13.4737 13.2308)';
// 先把 19x26 图案转成 26x19 横向，再映射到横牌牌面 344x256。
const H_PATTERN = 'translate(8 37) scale(13.2308 13.4737) translate(26 0) rotate(90)';

function verticalSvg(pattern) {
  return HEAD + 'viewBox="0 0 272 389">' + frameVertical() +
    '<g transform="' + V_PATTERN + '">' + pattern + '</g></svg>';
}

function horizontalSvg(pattern, prefix) {
  return HEAD + 'viewBox="0 0 360 301">' + frameHorizontal(prefix || 'mjH') +
    '<g transform="' + H_PATTERN + '">' + pattern + '</g></svg>';
}

/** 杠：两张横牌上下叠放，下牌 y=268，上牌 y=0 盖住其顶部 33px。 */
function kanSvg(patternA, patternB) {
  const tile = (p, y, prefix) => '<g transform="translate(0 ' + y + ')">' + horizontalSvg(p, prefix) + '</g>';
  // 内层 svg 要覆盖父级 viewBox，这里去掉外层 <svg> 直接嵌 <g>。
  const inner = (p, prefix) => frameHorizontal(prefix) +
    '<g transform="' + H_PATTERN + '">' + p + '</g>';
  return HEAD + 'viewBox="0 0 360 569">' +
    '<g transform="translate(0 268)">' + inner(patternB, 'mjKb') + '</g>' +
    '<g transform="translate(0 0)">' + inner(patternA, 'mjKa') + '</g>' +
    '</svg>';
}

const patterns = await loadPatterns();

// --- 竖：37 张数牌/字牌 + 8 张花牌 ---
const vertical = {};
const baseKeys = [];
for (const suit of SUITS) for (let n = 0; n <= 9; n++) baseKeys.push(n + suit);
for (let n = 1; n <= 7; n++) baseKeys.push(n + 'z');
for (const key of [...baseKeys, ...FLOWERS]) vertical[key] = verticalSvg(patterns[key]);

// --- 横：37 张（无花牌） ---
const horizontal = {};
for (const key of baseKeys) horizontal[key] = horizontalSvg(patterns[key]);

// --- 杠：按现有牌名清单（00m、05m、11z…），两张牌上下叠 ---
const kanKeys = [];
for (const suit of SUITS) {
  for (const pair of ['00', '05', '11', '22', '33', '44', '55', '50', '66', '77', '88', '99']) {
    kanKeys.push(pair + suit);
  }
}
for (const n of [1, 2, 3, 4, 5, 6, 7]) kanKeys.push(String(n) + String(n) + 'z');
kanKeys.push('55z');
const kan = {};
for (const key of [...new Set(kanKeys)].sort()) {
  const suit = key[2];
  const a = key[0] + suit;
  const b = key[1] + suit;
  kan[key] = kanSvg(patterns[a], patterns[b]);
}

const styles = {
  flat: {
    label: '扁平风格',
    engine: 'svg',
    aspect: 19 / 26,
    border: true,
  },
  'default-vertical': {
    label: '默认风格·竖',
    engine: 'svg',
    aspect: 272 / 389,
    tiles: vertical,
  },
  'default-horizontal': {
    label: '默认风格·横',
    engine: 'svg',
    aspect: 360 / 301,
    tiles: horizontal,
  },
  'default-kan': {
    label: '默认风格·杠',
    engine: 'svg',
    aspect: 360 / 569,
    tiles: kan,
  },
};

const content =
  '/* 由 build-styles.mjs 自动生成，请勿手动编辑。图案来源：SVG 矢量图/透明/*.svg */\n' +
  'window.MJ_STYLES = ' + JSON.stringify(styles) + ';\n';
await fs.writeFile(OUT, content, 'utf8');
console.log('竖 ' + Object.keys(vertical).length + ' 张，横 ' + Object.keys(horizontal).length +
  ' 张，杠 ' + Object.keys(kan).length + ' 张');
console.log('已写出 ' + path.relative(ROOT, OUT) + ' (' + (content.length / 1024).toFixed(0) + ' KB)');
