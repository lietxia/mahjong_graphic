#!/usr/bin/env node
/**
 * 为「自定义牌面背景色」工具生成雀魂（Majsoul）风格资源（majsoul-data.js）。
 *
 * 全部由 SVG 绘制，不使用 PNG 拼接：
 * - 牌框 / 牌背：按 blue 主题 PNG（80x129）逐像素采样重建，圆角用 figma-squircle
 *   视觉圆角（G2 连续，iOS 风格）；最外层 R=10（squircle 下 y=0 起点 x=6，匹配原图）；
 * - 牌面图案：直接复用「SVG 矢量图/透明/*.svg」（与 mjui.png 同一套图案），
 *   必须等比缩放（scale(4,4)），禁止非等比拉伸导致字形变形；
 * - 主题色可换：牌面顶部色带 + 牌背底色用占位符标记，运行时由
 *   tile-colorizer.js 按主题基色推导各层明暗、渐变后统一替换。牌面白底与图案不变。
 *
 * 结构来源（blue 主题实测，80x129，x=40 中轴 / y=64 中横）：
 *   牌面 5z：y0 #333 深边；y1-2 #3f56cd / y3-4 #2943c7 主题顶带；
 *            y5-10 #aaa 浅灰高光；y11+ #efefef 白牌面；x0/x79、y127 同色边。
 *   牌背 b ：y0 #333 深边；y1-4 #ddd 顶高光；y5-11 #3258da 主题深框带(7px)；
 *            y12 #7298ff / y13 #597fff 内圈两级高光；y14+ 渐变主体 #4c72f4→#3660f0；
 *            x1 深框 / x2 高光 / x4+ 渐变主体。渐变块明显内缩，四周留深蓝框带。
 *
 * 用法：node tools/custom-background/build-majsoul.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SVG_DIR = path.join(ROOT, 'SVG 矢量图/透明');
const OUT = path.join(ROOT, 'tools/custom-background/majsoul-data.js');

const FLOWERS = ['chun', 'xia', 'qiu', 'dong', 'mei', 'lan', 'zhu', 'ju'];
const SUITS = ['m', 'p', 's'];

// ---- figma-squircle（v1.1.0 MIT）移植，与 build-styles.mjs 同一套视觉圆角 ----
const CORNER_SMOOTHING = 0.6;
const toRad = (d) => d * Math.PI / 180;
const f = (n) => Number(n).toFixed(4);

function cornerParams(radius, smoothing, budget) {
  const r = Math.min(radius, budget);
  const s = Math.min(smoothing, budget / r - 1);
  const p = Math.min((1 + s) * r, budget);
  const arcMeasure = 90 * (1 - s);
  const as = Math.sin(toRad(arcMeasure / 2)) * r * Math.SQRT2;
  const p3ToP4 = r * Math.tan(toRad((90 - arcMeasure) / 4));
  const angleBeta = 45 * s;
  const c = p3ToP4 * Math.cos(toRad(angleBeta));
  const d = c * Math.tan(toRad(angleBeta));
  const b = (p - as - c - d) / 3;
  return { a: 2 * b, b, c, d, p, as, r };
}

/** 生成 w×h、圆角半径 rx/ry 的 squircle path；rx≠ry 时纵向 scale 拉伸。 */
function squirclePath(w, h, rx, ry) {
  const ky = ry / rx;
  const hh = h / ky;
  const t = cornerParams(rx, CORNER_SMOOTHING, Math.min(w, hh) / 2);
  const { a, b, c, d, p, as, r } = t;
  const arc = 'a ' + f(r) + ' ' + f(r) + ' 0 0 1 ';
  const tr = 'c ' + f(a) + ' 0 ' + f(a + b) + ' 0 ' + f(a + b + c) + ' ' + f(d) + ' ' +
    arc + f(as) + ' ' + f(as) + ' c ' + f(d) + ' ' + f(c) + ' ' + f(d) + ' ' + f(b + c) + ' ' + f(d) + ' ' + f(a + b + c);
  const br = 'c 0 ' + f(a) + ' 0 ' + f(a + b) + ' ' + f(-d) + ' ' + f(a + b + c) + ' ' +
    arc + f(-as) + ' ' + f(as) + ' c ' + f(-c) + ' ' + f(d) + ' ' + f(-(b + c)) + ' ' + f(d) + ' ' + f(-(a + b + c)) + ' ' + f(d);
  const bl = 'c ' + f(-a) + ' 0 ' + f(-(a + b)) + ' 0 ' + f(-(a + b + c)) + ' ' + f(-d) + ' ' +
    arc + f(-as) + ' ' + f(-as) + ' c ' + f(-d) + ' ' + f(-c) + ' ' + f(-d) + ' ' + f(-(b + c)) + ' ' + f(-d) + ' ' + f(-(a + b + c));
  const tl = 'c 0 ' + f(-a) + ' 0 ' + f(-(a + b)) + ' ' + f(d) + ' ' + f(-(a + b + c)) + ' ' +
    arc + f(as) + ' ' + f(-as) + ' c ' + f(c) + ' ' + f(-d) + ' ' + f(b + c) + ' ' + f(-d) + ' ' + f(a + b + c) + ' ' + f(-d);
  const dp = 'M ' + f(w - p) + ' 0 ' + tr + ' L ' + f(w) + ' ' + f(hh - p) + ' ' + br +
    ' L ' + f(p) + ' ' + f(hh) + ' ' + bl + ' L 0 ' + f(p) + ' ' + tl + ' Z';
  return { d: dp, ky };
}

/** 生成带 g transform 的 squircle path 片段。 */
function shape(x, y, w, h, rx, ry, fill, extra = '') {
  const { d, ky } = squirclePath(w, h, rx, ry);
  return '<g transform="translate(' + f(x) + ' ' + f(y) + ') scale(1 ' + f(ky) + ')">' +
    '<path d="' + d + '" fill="' + fill + '"' + extra + '/></g>';
}

// ---- 主题色占位符 ----
// 运行时 tile-colorizer.js 按用户选的主色推导：
//   {{TONE}}  顶带深蓝（blue=#2943c7）      {{TONE2}} 顶带亮蓝（#3f56cd）
//   {{DEEP}}  牌背深框（#3258da）           {{HI1}} 内圈高光（#6996ff）
//   {{HI2}}   内圈次高光（#5077ff）         {{MAIN_TOP}} 牌背渐变顶（#4c72f4）
//   {{MAIN_BOT}} 牌背渐变底（#3660f0）
// 牌面白底 #efefef、浅灰 #aaa、深边 #333、顶高光 #ddd 全部固定不换。

const EDGE = '#333333';   // 深灰外边
const LIGHT = '#aaaaaa';  // 浅灰高光 / 灰带
const FACE = '#efefef';   // 白牌面（固定）
const BACK_HI = '#dddddd'; // 牌背顶部高光（固定）

/**
 * 最外层圆角半径（squircle R=10 时 y=0 最左实心 x=6，精确匹配原 PNG；
 * 旧值 R=6 只有 x=3，圆角明显偏小偏方）。逐层内缩 1px 保持同心。
 */
const OUTER_R = 10;

/**
 * 顶部装饰区垂直放大倍数：把牌面/牌背最上方那条色带区高度 ×1.3。
 * 关键：不是整体 scale（那会改变圆角曲率），而是保持每层圆角半径不变，
 * 只把每层「露出起点」相对顶边(y=1)的偏移乘 TOP_SCALE，底边保持原样。
 * 于是色带区变高、圆角形状分毫不变。牌面图案随白面起点同步下移。
 */
const TOP_SCALE = 1.3;
const topY = (y) => (y <= 1 ? y : 1 + (y - 1) * TOP_SCALE);

/**
 * 牌面框（80x129）：深灰外框 + 主题蓝顶带 + 浅灰高光带 + 白牌面。
 * 每层错位叠放、圆角 squircle（外框 R=10，逐层内缩）。
 * 顶部装饰区(原 y1-10, 10px)按 TOP_SCALE 放大到 y1-14, 13px；各层圆角半径不变，
 * 只把露出起点 topY() 下移、高度相应缩短到原底边(128/127)，保证底边与四角不动。
 */
function faceFrame() {
  const yTone = topY(4);   // 主题蓝深带 4 -> 4.9
  const yLight = topY(5);  // 浅灰高光带 5 -> 6.2
  const yFace = topY(11);  // 白牌面 11 -> 14
  return (
    shape(0, 0, 80, 129, OUTER_R, OUTER_R, EDGE) +                              // 深灰底(全高)
    shape(1, 1, 78, 127, OUTER_R - 1, OUTER_R - 1, '{{TONE2}}') +               // 主题蓝亮带 y1起
    shape(1, yTone, 78, 128 - yTone, OUTER_R - 1, OUTER_R - 1, '{{TONE}}') +    // 主题蓝深带
    shape(1, yLight, 78, 128 - yLight, OUTER_R - 1, OUTER_R - 1, LIGHT) +       // 浅灰高光带
    shape(2, yFace, 76, 127 - yFace, OUTER_R - 2, OUTER_R - 2, FACE)            // 白牌面,x2起,底127
  );
}

/**
 * 牌背（80x129）——严格按 blue 原图逐像素重建（不再是"主体铺满 + 一条描边"）：
 *   外框 EDGE(#333) → 主题深蓝底框 DEEP → 顶部浅灰高光 →
 *   内框高光外缘 HI1 → 次高光 HI2 → 内缩渐变主体（明显四周留深蓝框带）。
 *
 * 原图实测（80x129，中轴 x=40 / 中横 y=64）：
 *   y0 #333；y1-4 #ddd 顶高光；y5-11 #3258da 深框带(7px)；y12 #7298ff 高光峰；
 *   y13 #597fff；y14+ 纵向渐变主体。
 *   x0 #333；x1 #3258da 深框；x2 #6996ff 高光峰；x3 #5077ff；x4+ 渐变主体。
 *   底部 y125 主体、y126 次高光、y127 高光、y128 深框。
 *
 * 关键——顶部浅灰高光必须是「层叠卡片」结构：浅灰是一层全高圆角矩形(x1,y1,整张牌高)，
 * 主题深蓝层从 y5 才开始并盖住浅灰下半部，只在顶部露出 y1-4 的弧形浅灰边。
 * 若把浅灰画成独立的矮矩形(shape(1,1,78,3.5))，圆角半径会被高度压扁成近直线，
 * 顶部变成平直切断的白条——这正是旧版的错误。实测两种结构的中轴分层相同，
 * 但顶部每层非透明 x 范围（y0:6..73 / y1:4..75 / y2:3..76 / y3:2..77 / y4:1..78）
 * 只有层叠结构与原图逐像素吻合。
 *
 * 顶部装饰区(浅灰+深蓝框带, 原 y1-11, 11px)按 TOP_SCALE 放大到 y1-15.3, 约14.3px：
 * 各层起点用 topY() 放大偏移，底边保持原样、圆角半径不变。
 */
function backFrame() {
  const yDeep = topY(5);    // 深蓝层 5 -> 6.2
  const yHi1 = topY(12);    // 内框高光外缘 12 -> 15.3
  const yHi2 = topY(13);    // 次高光 13 -> 16.6
  const yBody = topY(14);   // 渐变主体 14 -> 17.9
  return (
    shape(0, 0, 80, 129, OUTER_R, OUTER_R, EDGE) +                                        // 深灰外框(全高)
    shape(1, 1, 78, 127, OUTER_R - 1, OUTER_R - 1, BACK_HI) +                             // 浅灰全高层(顶部弧形露出)
    shape(1, yDeep, 78, 128 - yDeep, OUTER_R - 1, OUTER_R - 1, '{{DEEP}}') +              // 主题深蓝层(从y6.2起)
    shape(2, yHi1, 76, 127 - yHi1, OUTER_R - 2, OUTER_R - 2, '{{HI1}}') +                 // 内框高光外缘
    shape(3, yHi2, 74, 126 - yHi2, OUTER_R - 3, OUTER_R - 3, '{{HI2}}') +                 // 次高光
    shape(4, yBody, 72, 125 - yBody, OUTER_R - 3.5, OUTER_R - 3.5, 'url(#mjGrad)', ' data-theme-body="1"') // 渐变主体
  );
}

// SVG 前缀：含渐变定义（渐变色用占位符，运行时一起替换）与图案阴影 filter。
// 图案 filter #mjPattern 同时做两层阴影（都只作用于「图案」，不影响牌框/白底）：
//  1) 白色浮雕阴影：feFlood 白 → feComposite 用图案 alpha 裁成白色剪影 → feOffset 下移 → 垫在图案下；
//  2) 半透明黑内阴影：图案 alpha 减去「模糊+偏移后的 alpha」得到内边缘带 → feFlood 黑裁进去 → 叠在图案上。
// 两层都作用在带 scale(4 4) 的 group 上，所有偏移/模糊会被放大 4 倍：
// PATTERN_SHADOW_DY=0.375 对应牌面 1.5px 白阴影；INSET_BLUR=0.3 对应牌面约 1.2px 黑内阴影。
const PATTERN_SHADOW_DY = 0.375; // 牌面白影距离 1.5px / 4

// ---- 图案内阴影（半透明黑，沿图案内侧一圈）----
const INSET_OPACITY = 0.5;  // 半透明黑浓度，0=关闭
const INSET_BLUR = 0.3;     // 内影范围（filter 坐标单位，×4 ≈ 牌面 1.2px）
const INSET_DY = 0.4;       // 内影偏移（filter 坐标单位，×4 ≈ 牌面 1.6px）

const HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 129">' +
  '<defs><linearGradient id="mjGrad" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="{{MAIN_TOP}}"/>' +
  '<stop offset="1" stop-color="{{MAIN_BOT}}"/>' +
  '</linearGradient>' +
  '<filter id="mjPattern" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">' +
  // 白浮雕阴影（垫底）
  '<feFlood flood-color="#ffffff" flood-opacity="1" result="w"/>' +
  '<feComposite in="w" in2="SourceAlpha" operator="in" result="sil"/>' +
  '<feOffset in="sil" dx="0" dy="' + f(PATTERN_SHADOW_DY) + '" result="sh"/>' +
  // 半透明黑内阴影（叠在图案上）
  (INSET_OPACITY > 0
    ? '<feGaussianBlur in="SourceAlpha" stdDeviation="' + String(INSET_BLUR) + '" result="ib"/>' +
      '<feOffset in="ib" dx="0" dy="' + String(INSET_DY) + '" result="io"/>' +
      '<feComposite in="SourceAlpha" in2="io" operator="out" result="iedge"/>' +
      '<feFlood flood-color="#000000" flood-opacity="' + String(INSET_OPACITY) + '" result="icol"/>' +
      '<feComposite in="icol" in2="iedge" operator="in" result="ishadow"/>'
    : '') +
  // 合成：白阴影 → 原图案 → 黑内阴影
  '<feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/>' +
  (INSET_OPACITY > 0 ? '<feMergeNode in="ishadow"/>' : '') +
  '</feMerge>' +
  '</filter></defs>';

/**
 * 牌面 SVG：牌框 + 透明图案。
 * 图案必须等比缩放（scale(4,4)），保持 19x26 viewBox 的长宽比，不能拉伸变形。
 *
 * 垂直居中以 1p 圆形校对：1p 是 15x15 正圆，内容中心在 viewBox 的 (9.47,12.975)。
 * 图案在牌面上的中心 = translateY + 12.975*4；要落在白面几何中心 (yFace+127)/2，
 * 故 translateY = (topY(11)+127)/2 - 12.975*4。这样 1p 精确居中，且 TOP_SCALE 变化时
 * 白面中心移动，图案随之自动保持居中（不再用旧的"跟随白面顶部下移"算法，那个会偏下）。
 */
const FACE_BOTTOM = 127;             // 白牌面底边（固定）
const PATTERN_CY = 12.975;           // 1p 圆形内容中心在 viewBox 的 y（实测正圆15x15居中值）
const PATTERN_SCALE = 4;
const PATTERN_DY = (topY(11) + FACE_BOTTOM) / 2 - PATTERN_CY * PATTERN_SCALE;
function faceTile(pattern) {
  // 图案自带 filter（白浮雕阴影 + 黑色内阴影，只作用于图案）；5z 白牌无图案无可见效果。
  return HEAD + faceFrame() +
    '<g transform="translate(2.2 ' + f(PATTERN_DY) + ') scale(4 4)" filter="url(#mjPattern)">' +
    pattern + '</g></svg>';
}

/** 牌背 SVG（牌背无图案，不加内阴影）。 */
function backTile() {
  return HEAD + backFrame() + '</svg>';
}

// ---- 读取透明 SVG 图案（内联 class→fill，避免串色）----
async function loadPatterns() {
  const files = (await fs.readdir(SVG_DIR)).filter((x) => x.toLowerCase().endsWith('.svg'));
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
  patterns['5z'] = ''; // 白牌无图案
  return patterns;
}

const patterns = await loadPatterns();

// 牌名清单（与 mjui 图集一致：37 张基础牌，无花牌）
const keys = [];
for (const suit of SUITS) for (let n = 0; n <= 9; n++) keys.push(n + suit);
for (let n = 1; n <= 7; n++) keys.push(n + 'z');

const tiles = {};
for (const key of keys) tiles[key] = faceTile(patterns[key] || '');
const back = backTile();

// blue 主题的默认色（供 UI 初始显示与推导基准）
const theme = {
  label: '雀魂',
  // 导出/预览比例统一成默认风格竖牌 272:389；牌本身仍按 SVG viewBox 80:129
  // 等比 contain 居中绘制（drawTile 的 contain 选项），左右留透明边、不拉伸变形。
  aspect: 272 / 389,
  svgAspect: 80 / 129,
  tiles,
  back,
  // 各主题的基准主色（用于 UI 预设）；blue 为默认
  presets: {
    blue: '#3258da', cyan: '#1289c4', dark: '#333333', green: '#088370',
    orange: '#f46d00', pink: '#ee86c8', purple: '#6e26c0', red: '#ba244b',
    rose: '#ba244b', yellow: '#dbb711', xinren: '#ffa8a8', black: '#343434',
  },
};

const content =
  '/* 由 build-majsoul.mjs 自动生成，请勿手动编辑。牌框/牌背纯 SVG，图案来源：SVG 矢量图/透明/ */\n' +
  'window.MJ_MAJSOUL = ' + JSON.stringify(theme) + ';\n';
await fs.writeFile(OUT, content, 'utf8');

// ---- 参数化数据：纯图案 + 默认细节参数，供浏览器端 majsoul-builder.js 实时重建 ----
// 默认值与上面生成成品 SVG 所用的常量完全一致，保证「不加参数时」浏览器端
// 重建的 SVG 与本文件里的成品逐字节相同（可对比验证）。
const DEFAULTS = {
  outerR: OUTER_R,          // 外框圆角半径
  smoothing: CORNER_SMOOTHING, // 视觉圆角平滑度 0~1
  topScale: TOP_SCALE,      // 顶部装饰区垂直倍率
  patternScale: PATTERN_SCALE, // 图案等比缩放
  patternX: 2.2,            // 图案水平位置
  patternDy: 0,             // 图案垂直微调（牌面坐标 px，正值下移）
  shadowPx: PATTERN_SHADOW_DY * 4, // 白色浮雕阴影下移（牌面坐标 px，0=关闭）
  shadowOpacity: 1,         // 白色浮雕阴影浓度
  insetOpacity: INSET_OPACITY, // 图案黑色内阴影浓度（0=关闭）
  insetBlur: INSET_BLUR,    // 图案内阴影模糊（filter 坐标单位）
  insetDy: INSET_DY,        // 图案内阴影垂直偏移（filter 坐标单位）
  edge: EDGE,               // 深灰外边
  light: LIGHT,             // 浅灰高光带
  face: FACE,               // 白牌面
  backHi: BACK_HI,          // 牌背顶部浅灰高光
};

const PATTERNS_OUT = path.join(ROOT, 'tools/custom-background/majsoul-patterns.js');
const pcontent =
  '/* 由 build-majsoul.mjs 自动生成，请勿手动编辑。供 majsoul-builder.js 实时参数化重建。 */\n' +
  'window.MJ_MAJSOUL_PATTERNS = ' + JSON.stringify({
    keys: keys,
    patterns: patterns,
    presets: theme.presets,
    defaults: DEFAULTS,
    aspect: theme.aspect,
    svgAspect: theme.svgAspect,
  }) + ';\n';
await fs.writeFile(PATTERNS_OUT, pcontent, 'utf8');

console.log('雀魂牌面 ' + keys.length + ' 张 + 牌背 1 张');
console.log('已写出 ' + path.relative(ROOT, OUT) + ' (' + (content.length / 1024).toFixed(0) + ' KB)');
console.log('已写出 ' + path.relative(ROOT, PATTERNS_OUT) + ' (' + (pcontent.length / 1024).toFixed(0) + ' KB)');
