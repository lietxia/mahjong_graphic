#!/usr/bin/env node
/**
 * 把透明背景的牌面 SVG 内嵌到 tiles-data.js。
 *
 * 为什么要内嵌：自定义背景色工具需要直接用 file:// 双击打开 index.html 使用，
 * 浏览器在 file:// 下用 fetch 读取本地 SVG 会被 CORS 拦截，所以构建期把 SVG
 * 内容打包成一个 JS 文件（生成本地数据，不依赖网络）。
 *
 * 用法：node tools/custom-background/build-data.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SVG_DIR = path.join(ROOT, 'SVG 矢量图/透明');
const OUT = path.join(ROOT, 'tools/custom-background/tiles-data.js');

const files = (await fs.readdir(SVG_DIR)).filter((f) => f.toLowerCase().endsWith('.svg')).sort();
const tiles = {};
for (const file of files) {
  const name = path.basename(file, '.svg');
  // 去掉 XML 声明，减少体积；浏览器解析 SVG data URL 不需要它。
  const svg = (await fs.readFile(path.join(SVG_DIR, file), 'utf8'))
    .replace(/^\s*<\?xml[^>]*\?>\s*/i, '')
    .trim();
  tiles[name] = svg;
}

// 日本麻将的「白」（5z）没有任何图案，所以透明 SVG 目录本来就没有 5z.svg。
// 这里补一个空的 SVG 骨架：换色时由 tile-colorizer.js 只画底色和边框，得到正确的空白牌。
tiles['5z'] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 19 26"></svg>';

// 重新按牌名排序，让 5z 回到 4z 与 6z 之间，而不是排在最后。
const sorted = {};
for (const key of Object.keys(tiles).sort()) sorted[key] = tiles[key];

const content =
  '/* 由 build-data.mjs 自动生成，请勿手动编辑。source: SVG 矢量图/透明/*.svg */\n' +
  'window.MJ_TILES = ' +
  JSON.stringify(sorted, null, 2) +
  ';\n';
await fs.writeFile(OUT, content, 'utf8');
console.log(`已内嵌 ${Object.keys(tiles).length} 张牌面（含空白 5z） -> ${path.relative(ROOT, OUT)}`);
