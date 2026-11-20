#!/usr/bin/env node
/**
 * 把 SVG 矢量牌面批量渲染为固定尺寸的 PNG。
 *
 * 背景：仓库里的牌面 SVG 统一使用 viewBox="0 0 19 26"（宽高比 19:26），
 * 但旧 PNG 是手工导出/截图，出现 271x360、272x359、360x568 等多种尺寸，
 * 且长宽比与矢量源不一致，导致同一套牌在不同地方显示比例有差异。
 *
 * 方案：使用 sharp（libvips + librsvg）按固定像素尺寸渲染，保持 19:26 比例。
 * 用法：
 *   node tools/svg2png/generate.mjs               # 生成
 *   TILE_WIDTH=512 node tools/svg2png/generate.mjs # 自定义宽度（高度按比例取整）
 *   node tools/svg2png/generate.mjs --verify       # 只校验尺寸，不写文件
 *
 * 依赖安装：cd tools/svg2png && npm install
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = new Set(process.argv.slice(2));
const verifyOnly = args.has('--verify');
const skipLegacy = args.has('--no-normalize');

// 默认 380x520：正好是 19:26 的 20 倍，整数倍缩放，不产生插值形变。
const WIDTH = Number.parseInt(process.env.TILE_WIDTH || '380', 10);
const HEIGHT = Math.round((WIDTH * 26) / 19);

// 花色牌/字牌沿用 f 前缀；花牌沿用 flat_ 前缀，保持与仓库历史命名兼容。
const FLOWER_NAMES = new Set(['chun', 'xia', 'qiu', 'dong', 'mei', 'lan', 'zhu', 'ju']);

const SETS = [
  {
    svgDir: 'SVG 矢量图/带背景',
    outDir: 'PNG 位图/扁平风格',
    fileName: (base) => (FLOWER_NAMES.has(base) ? `flat_${base}.png` : `f${base}.png`),
  },
  {
    svgDir: 'SVG 矢量图/透明',
    outDir: 'PNG 位图/透明背景/固定尺寸',
    fileName: (base) => `${base}.png`,
  },
];

async function listFiles(dir, suffix) {
  const result = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await listFiles(full, suffix)));
    else if (entry.name.toLowerCase().endsWith(suffix)) result.push(full);
  }
  return result.sort();
}

async function renderSvgSets() {
  let count = 0;
  for (const set of SETS) {
    const svgDir = path.join(ROOT, set.svgDir);
    const outDir = path.join(ROOT, set.outDir);
    await fs.mkdir(outDir, { recursive: true });

    const generated = new Set();
    for (const svgPath of await listFiles(svgDir, '.svg')) {
      const base = path.basename(svgPath, path.extname(svgPath));
      const outName = set.fileName(base);
      generated.add(path.basename(outName));

      if (verifyOnly) continue;
      const svg = await fs.readFile(svgPath);
      // fit:fill 不会留白；因为 viewBox 与目标比例一致，实际是等比缩放。
      const png = await sharp(svg, { density: 96 })
        .resize(WIDTH, HEIGHT, { fit: 'fill' })
        .png({ compressionLevel: 9, palette: false })
        .toBuffer();
      await fs.writeFile(path.join(outDir, outName), png);
      count += 1;
    }

    if (!verifyOnly && !skipLegacy) {
      // 旧版导出的图片（如 f0mn.png、style2 系列、牌背）不是 SVG 衍生，
      // 但也要缩放到同一尺寸：等比 contain + 透明留白，绝不拉伸变形。
      for (const pngPath of await listFiles(outDir, '.png')) {
        if (generated.has(path.basename(pngPath))) continue;
        const buf = await sharp(pngPath)
          .resize(WIDTH, HEIGHT, {
            fit: 'contain',
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .png({ compressionLevel: 9 })
          .toBuffer();
        await fs.writeFile(pngPath, buf);
        count += 1;
      }
    }
  }
  return count;
}

async function verifySizes() {
  const bad = [];
  let total = 0;
  for (const set of SETS) {
    for (const pngPath of await listFiles(path.join(ROOT, set.outDir), '.png')) {
      total += 1;
      const meta = await sharp(pngPath).metadata();
      if (meta.width !== WIDTH || meta.height !== HEIGHT) {
        bad.push(`${path.relative(ROOT, pngPath)}: ${meta.width}x${meta.height}`);
      }
    }
  }
  console.log(`尺寸校验：${total - bad.length}/${total} 张为 ${WIDTH}x${HEIGHT}`);
  if (bad.length) {
    console.error('尺寸不一致：\n' + bad.join('\n'));
    process.exitCode = 1;
  }
}

const count = await renderSvgSets();
if (!verifyOnly) console.log(`已生成/归一化 ${count} 张 PNG，尺寸 ${WIDTH}x${HEIGHT}`);
await verifySizes();
