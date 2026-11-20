/**
 * 麻将牌换色渲染核心（浏览器 Canvas）。
 *
 * 设计目标：离线工具和未来的在线改色页面共用同一套逻辑。
 * 采用传统脚本 + window.TileColorizer 全局对象，而不是 ES module，
 * 这样 file:// 双击打开 index.html 时也能直接运行（module 会被 CORS 拦截）。
 *
 * 全部风格都是 SVG：
 * - 扁平风格的透明 SVG 没有牌面，由 applyBackground 插入 squircle 牌面与边框；
 * - 默认风格的 SVG 自带 squircle 立体外框，牌面 path 带 data-face="1"，只替换它的 fill。
 */
(function (global) {
  'use strict';

  var DEFAULT_VIEWBOX = { width: 19, height: 26 };
  var FACE_RECT = { x: 0.12, y: 0.12, width: 18.75, height: 25.75, rx: 1.88, ry: 1.88 };
  // 视觉圆角（squircle / G2 连续，iOS 图标风格）。移植自 figma-squircle v1.1.0 (MIT)，
  // 普通 <rect rx ry> 是 G1 圆弧，曲率在直线/圆弧接点突变，肉眼觉得生硬。
  var CORNER_SMOOTHING = 0.6;

  function sqToRad(d) { return d * Math.PI / 180; }
  function sqf(n) { return Number(n).toFixed(4); }
  function cornerParams(radius, smoothing, budget) {
    var r = Math.min(radius, budget);
    var s = Math.min(smoothing, budget / r - 1);
    var p = Math.min((1 + s) * r, budget);
    var arcMeasure = 90 * (1 - s);
    var as = Math.sin(sqToRad(arcMeasure / 2)) * r * Math.SQRT2;
    var p3ToP4 = r * Math.tan(sqToRad((90 - arcMeasure) / 4));
    var angleBeta = 45 * s;
    var c = p3ToP4 * Math.cos(sqToRad(angleBeta));
    var d = c * Math.tan(sqToRad(angleBeta));
    var b = (p - as - c - d) / 3;
    return { a: 2*b, b: b, c: c, d: d, p: p, as: as, r: r };
  }
  /** 生成 w×h、圆角半径 r 的 squircle path（rx=ry，无椭圆拉伸）。 */
  function squirclePath(w, h, r, ox, oy) {
    var t = cornerParams(r, CORNER_SMOOTHING, Math.min(w, h) / 2);
    var a = t.a, b = t.b, c = t.c, d = t.d, p = t.p, as = t.as;
    var arc = 'a ' + sqf(r) + ' ' + sqf(r) + ' 0 0 1 ';
    var tr = 'c ' + sqf(a) + ' 0 ' + sqf(a+b) + ' 0 ' + sqf(a+b+c) + ' ' + sqf(d) + ' ' +
      arc + sqf(as) + ' ' + sqf(as) + ' c ' + sqf(d) + ' ' + sqf(c) + ' ' + sqf(d) + ' ' + sqf(b+c) + ' ' + sqf(d) + ' ' + sqf(a+b+c);
    var br = 'c 0 ' + sqf(a) + ' 0 ' + sqf(a+b) + ' ' + sqf(-d) + ' ' + sqf(a+b+c) + ' ' +
      arc + sqf(-as) + ' ' + sqf(as) + ' c ' + sqf(-c) + ' ' + sqf(d) + ' ' + sqf(-(b+c)) + ' ' + sqf(d) + ' ' + sqf(-(a+b+c)) + ' ' + sqf(d);
    var bl = 'c ' + sqf(-a) + ' 0 ' + sqf(-(a+b)) + ' 0 ' + sqf(-(a+b+c)) + ' ' + sqf(-d) + ' ' +
      arc + sqf(-as) + ' ' + sqf(-as) + ' c ' + sqf(-d) + ' ' + sqf(-c) + ' ' + sqf(-d) + ' ' + sqf(-(b+c)) + ' ' + sqf(-d) + ' ' + sqf(-(a+b+c));
    var tl = 'c 0 ' + sqf(-a) + ' 0 ' + sqf(-(a+b)) + ' ' + sqf(d) + ' ' + sqf(-(a+b+c)) + ' ' +
      arc + sqf(as) + ' ' + sqf(-as) + ' c ' + sqf(c) + ' ' + sqf(-d) + ' ' + sqf(b+c) + ' ' + sqf(-d) + ' ' + sqf(a+b+c) + ' ' + sqf(-d);
    var dPath = 'M ' + sqf(ox + w - p) + ' ' + sqf(oy) + ' ' + tr +
      ' L ' + sqf(ox + w) + ' ' + sqf(oy + h - p) + ' ' + br +
      ' L ' + sqf(ox + p) + ' ' + sqf(oy + h) + ' ' + bl +
      ' L ' + sqf(ox) + ' ' + sqf(oy + p) + ' ' + tl + ' Z';
    return dPath;
  }

  function normalizeHex(value) {
    var s = String(value == null ? '' : value).trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    return /^#[0-9a-f]{6}$/.test(s) ? s : null;
  }

  // ---- 雀魂主题色：从一个主色推导各层明暗（保持色相，调明度/饱和度）----
  function hex2rgb(hex) {
    hex = normalizeHex(hex) || '#000000';
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  }
  function rgb2hex(r, g, b) {
    var h = function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); };
    return '#' + h(r) + h(g) + h(b);
  }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var h = 0, s = 0, l = (mx + mn) / 2;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hsl2hex(h, s, l) {
    function hue(p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      r = hue(p, q, h + 1 / 3); g = hue(p, q, h); b = hue(p, q, h - 1 / 3);
    }
    return rgb2hex(r * 255, g * 255, b * 255);
  }
  /** 按主色推导雀魂主题的各层色。偏移标定自 blue 原图（相对主色 #3258da 的 HSL 差）。 */
  function majsoulTheme(baseHex) {
    var rgb = hex2rgb(baseHex), hsl = rgb2hsl(rgb[0], rgb[1], rgb[2]);
    var h = hsl[0], s = hsl[1], l = hsl[2];
    var cl = function (v) { return Math.max(0, Math.min(1, v)); };
    // 偏移量来自实测：blue 主色 h0.629 s0.694 l0.525 → 各层 HSL 差。
    // 顶带略暗且低饱和；高光更亮更饱和；渐变主体略亮略饱和。
    return {
      TONE:    hsl2hex(h, cl(s - 0.036), cl(l - 0.054)),   // 顶带深 #2943c7
      TONE2:   hsl2hex(h, cl(s - 0.107), l),               // 顶带亮 #3f56cd
      DEEP:    normalizeHex(baseHex) || '#3258da',         // 深框 = 主色
      HI1:     hsl2hex(h, cl(s + 0.306), cl(l + 0.181)),   // 内框高光 #6996ff
      HI2:     hsl2hex(h, cl(s + 0.306), cl(l + 0.132)),   // 次高光 #5077ff
      MAIN_TOP:hsl2hex(h, cl(s + 0.190), cl(l + 0.102)),   // 渐变顶 #4c72f4
      MAIN_BOT:hsl2hex(h, cl(s + 0.167), cl(l + 0.051))    // 渐变底 #3660f0
    };
  }
  /** 替换雀魂 SVG 里的主题色占位符。 */
  function applyMajsoulTheme(svg, baseHex) {
    var t = majsoulTheme(baseHex);
    return String(svg).replace(/\{\{(\w+)\}\}/g, function (m, k) {
      return t[k] || '#000000';
    });
  }

  /**
   * 换底色。两种 SVG 结构：
   * 1. 带 data-face 的：只替换这块牌面 path 的 fill，外框与图案保持原样；
   * 2. 不带 data-face 的透明 SVG：在根节点后插入 squircle 牌面与环形边框（扁平风格）。
   */
  function applyBackground(svg, color, options) {
    var opts = options || {};
    var hex = normalizeHex(color) || '#f5f6f7';
    var str = String(svg);

    if (/\bdata-face="1"/i.test(str)) {
      // 默认风格牌面是 <path data-face="1" ... fill="..."/>（squircle 连续圆角）
      return str.replace(/(<path\b[^>]*\bdata-face="1"[^>]*\bfill=")[^"]*(")/i, '$1' + hex + '$2');
    }

    var border = opts.border !== false;
    var r = FACE_RECT;
    // 扁平牌面用 squircle 视觉圆角（G2 连续），而不是 G1 的 <rect rx>。
    var face = '<path d="' + squirclePath(r.width, r.height, r.rx, r.x, r.y) +
      '" fill="' + hex + '"/>';
    // 边框环 = 外 squircle − 内 squircle，fill-rule=evenodd 挖空成细线。
    // 与原 SVG 环形 path 同样的视觉宽度（0.25），但四角是连续圆角。
    var outline = '';
    if (border) {
      var outer = squirclePath(19, 26, 2, 0, 0);
      var inner = squirclePath(19 - 0.5, 26 - 0.5, 1.75, 0.25, 0.25);
      outline = '<path d="' + outer + ' ' + inner + '" fill-rule="evenodd" fill="#93989c"/>';
    }
    return str.replace(/(<svg\b[^>]*>)/i, '$1' + face + outline);
  }

  // ---- 麻将图案配色 ----
  // 图案（透明/*.svg）只用了这 5 种填充色，且这些色在牌框/白底中不会出现，
  // 因此在「原始图案 SVG」上替换 fill 即可换掉中间图案的颜色，不影响外框与牌面底色。
  var PATTERN_COLORS = [
    { key: 'green',   label: '深绿', from: '#005529' }, // 索子、发、花牌
    { key: 'darkred', label: '深红', from: '#881c21' }, // 万/筒/索数字、中、花牌
    { key: 'navy',    label: '深蓝', from: '#011833' }, // 筒子
    { key: 'red',     label: '大红', from: '#ca2a20' }, // 赤宝牌 0m/0p/0s
    { key: 'black',   label: '黑色', from: '#231815' }  // 万子、风牌
  ];

  /** 在原始图案 SVG 上替换 5 种图案填充色。map: {green:'#..', ...}；未给或与默认相同则跳过。 */
  function recolorPatterns(svg, map) {
    var str = String(svg || '');
    if (!map) return str;
    for (var i = 0; i < PATTERN_COLORS.length; i++) {
      var c = PATTERN_COLORS[i];
      var to = normalizeHex(map[c.key]);
      if (!to || to.toLowerCase() === c.from) continue;
      var re = new RegExp('(\\bfill\\s*=\\s*["\'])' + c.from + '(["\'])', 'gi');
      str = str.replace(re, function (_m, p1, p2) { return p1 + to + p2; });
    }
    return str;
  }

  /** 生成最终 SVG 字符串（图案换色 + 主题色/牌面底色），不依赖 canvas。 */
  function prepareSvg(svg, options) {
    var opts = options || {};
    var str = recolorPatterns(svg, opts.patternColors); // 先换图案色：此时 SVG 里还没有牌面底色，避免撞色
    if (opts.themeColor) str = applyMajsoulTheme(str, opts.themeColor);
    else str = applyBackground(str, opts.color, { border: opts.border });
    return str;
  }

  /**
   * 渲染可导出的 SVG：应用全部换色，并按导出尺寸设置 width/height。
   * contain=true 时用外层 svg + 居中 g 包裹，复现 PNG 的等比居中与透明边。
   */
  function renderTileSvg(svg, options) {
    var opts = options || {};
    var w = opts.width || 380, h = opts.height || 520;
    var str = prepareSvg(svg, opts);
    if (opts.contain) {
      var vb = viewBoxSize(str) || { width: w, height: h };
      var scale = Math.min(w / vb.width, h / vb.height);
      var dw = vb.width * scale, dh = vb.height * scale;
      var dx = (w - dw) / 2, dy = (h - dh) / 2;
      var inner = str.replace(/^\s*<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h +
        '" viewBox="0 0 ' + w + ' ' + h + '">' +
        '<g transform="translate(' + dx + ' ' + dy + ') scale(' + scale + ')">' + inner + '</g></svg>';
    }
    if (/<svg\b[^>]*>/i.test(str)) str = str.replace(/(<svg\b)/i, '$1 width="' + w + '" height="' + h + '"');
    return str;
  }

  function svgToBlob(svg) {
    return Promise.resolve(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  }

  function svgToDataUrl(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('SVG 解码失败')); };
      img.src = url;
    });
  }

  /** 从 SVG 字符串解析 viewBox 的宽高，用于等比 contain 绘制。 */
  function viewBoxSize(svg) {
    var m = /<svg\b[^>]*\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/i.exec(svg);
    if (!m) return null;
    var w = parseFloat(m[1]), h = parseFloat(m[2]);
    return w > 0 && h > 0 ? { width: w, height: h } : null;
  }

  /**
   * 核心：把一张牌画进 canvas（全部走 SVG，无位图采样）。
   * @param {HTMLCanvasElement} canvas 目标画布
   * @param {string} svg 牌面 SVG 字符串
   * @param {object} options { color, border, width, height, themeColor, contain }
   *   contain=true 时按 SVG 原始 viewBox 比例等比居中绘制，画布其余区域透明
   *   （用于雀魂：导出比例统一成默认竖牌 272:389，但牌形保持 80:129 不拉伸）。
   */
  async function drawTile(canvas, svg, options) {
    var opts = options || {};
    var width = opts.width || 380;
    var height = opts.height || 520;
    // 统一走 prepareSvg：图案换色 + 主题色/牌面底色。与 SVG 导出共用同一条换色链，保证两者一致。
    var tinted = prepareSvg(svg, opts);
    var img = await loadImage(svgToDataUrl(tinted));
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    if (opts.contain) {
      var vb = viewBoxSize(tinted) || { width: width, height: height };
      var scale = Math.min(width / vb.width, height / vb.height);
      var dw = vb.width * scale, dh = vb.height * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(img, 0, 0, width, height);
    }
    return canvas;
  }

  /** 按 viewBox 宽高比计算高度；未传 aspect 时按 19:26。 */
  function heightForWidth(width, aspect) {
    var a = aspect || DEFAULT_VIEWBOX.width / DEFAULT_VIEWBOX.height;
    return Math.round(Number(width) / a);
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob); }, 'image/png');
    });
  }

  /** 直接拿到可下载/可上传的 PNG data URL，便于在线版本复用。 */
  async function tileToDataUrl(svg, options) {
    var canvas = document.createElement('canvas');
    await drawTile(canvas, svg, options);
    return canvas.toDataURL('image/png');
  }

  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /** 极简 ZIP 打包（STORE 无压缩），让批量导出不依赖任何外部库。 */
  function buildZip(files) {
    var enc = new TextEncoder();
    var parts = [];
    var central = [];
    var offset = 0;
    for (var i = 0; i < files.length; i++) {
      var nameBytes = enc.encode(files[i].name);
      var data = files[i].data;
      var crc = crc32(data);
      var local = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 文件名
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      local.set(nameBytes, 30);
      parts.push(local, data);

      var cd = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);
      central.push(cd);
      offset += local.length + data.length;
    }
    var centralSize = central.reduce(function (n, c) { return n + c.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [eocd]), { type: 'application/zip' });
  }

  global.TileColorizer = {
    normalizeHex: normalizeHex,
    applyBackground: applyBackground,
    applyMajsoulTheme: applyMajsoulTheme,
    majsoulTheme: majsoulTheme,
    PATTERN_COLORS: PATTERN_COLORS,
    recolorPatterns: recolorPatterns,
    prepareSvg: prepareSvg,
    renderTileSvg: renderTileSvg,
    svgToBlob: svgToBlob,
    svgToDataUrl: svgToDataUrl,
    loadImage: loadImage,
    drawTile: drawTile,
    heightForWidth: heightForWidth,
    canvasToBlob: canvasToBlob,
    tileToDataUrl: tileToDataUrl,
    buildZip: buildZip
  };
})(window);
