/**
 * 雀魂风格 SVG 运行时生成器（浏览器端）。
 *
 * 与 build-majsoul.mjs 使用完全相同的绘制逻辑（squircle 视觉圆角、层叠牌框、
 * 图案等比居中、白色浮雕阴影），但把细节做成了参数——拖动滑块即可实时重建
 * 37 张牌面 + 牌背的 SVG，无需重跑 Node 构建脚本。
 *
 * 依赖：window.MJ_MAJSOUL_PATTERNS（build-majsoul.mjs 生成的纯图案数据）。
 * 用法：window.MajsoulBuilder.build(params) -> { tiles: {key:svg}, back: svg }
 * 不传 params 或传入与 defaults 相同的值时，生成的 SVG 与 majsoul-data.js 成品一致。
 */
(function (global) {
  'use strict';

  var DATA = global.MJ_MAJSOUL_PATTERNS || {};
  var DEFAULTS = DATA.defaults || {
    outerR: 10, smoothing: 0.6, topScale: 1.3, patternScale: 4,
    patternX: 2.2, patternDy: 0, shadowPx: 1.5, shadowOpacity: 1,
    insetOpacity: 0.5, insetBlur: 0.3, insetDy: 0.4,
    edge: '#333333', light: '#aaaaaa', face: '#efefef', backHi: '#dddddd'
  };

  var toRad = function (d) { return d * Math.PI / 180; };
  var f = function (n) { return Number(n).toFixed(4); };

  // ---- figma-squircle 视觉圆角（与 build-majsoul.mjs / tile-colorizer.js 同一套）----
  function cornerParams(radius, smoothing, budget) {
    var r = Math.min(radius, budget);
    var s = Math.min(smoothing, budget / r - 1);
    var p = Math.min((1 + s) * r, budget);
    var arcMeasure = 90 * (1 - s);
    var as = Math.sin(toRad(arcMeasure / 2)) * r * Math.SQRT2;
    var p3ToP4 = r * Math.tan(toRad((90 - arcMeasure) / 4));
    var angleBeta = 45 * s;
    var c = p3ToP4 * Math.cos(toRad(angleBeta));
    var d = c * Math.tan(toRad(angleBeta));
    var b = (p - as - c - d) / 3;
    return { a: 2 * b, b: b, c: c, d: d, p: p, as: as, r: r };
  }

  function squirclePath(w, h, rx, ry, smoothing) {
    var ky = ry / rx;
    var hh = h / ky;
    var t = cornerParams(rx, smoothing, Math.min(w, hh) / 2);
    var a = t.a, b = t.b, c = t.c, d = t.d, p = t.p, as = t.as, r = t.r;
    var arc = 'a ' + f(r) + ' ' + f(r) + ' 0 0 1 ';
    var tr = 'c ' + f(a) + ' 0 ' + f(a + b) + ' 0 ' + f(a + b + c) + ' ' + f(d) + ' ' +
      arc + f(as) + ' ' + f(as) + ' c ' + f(d) + ' ' + f(c) + ' ' + f(d) + ' ' + f(b + c) + ' ' + f(d) + ' ' + f(a + b + c);
    var br = 'c 0 ' + f(a) + ' 0 ' + f(a + b) + ' ' + f(-d) + ' ' + f(a + b + c) + ' ' +
      arc + f(-as) + ' ' + f(as) + ' c ' + f(-c) + ' ' + f(d) + ' ' + f(-(b + c)) + ' ' + f(d) + ' ' + f(-(a + b + c)) + ' ' + f(d);
    var bl = 'c ' + f(-a) + ' 0 ' + f(-(a + b)) + ' 0 ' + f(-(a + b + c)) + ' ' + f(-d) + ' ' +
      arc + f(-as) + ' ' + f(-as) + ' c ' + f(-d) + ' ' + f(-c) + ' ' + f(-d) + ' ' + f(-(b + c)) + ' ' + f(-d) + ' ' + f(-(a + b + c));
    var tl = 'c 0 ' + f(-a) + ' 0 ' + f(-(a + b)) + ' ' + f(d) + ' ' + f(-(a + b + c)) + ' ' +
      arc + f(as) + ' ' + f(-as) + ' c ' + f(c) + ' ' + f(-d) + ' ' + f(b + c) + ' ' + f(-d) + ' ' + f(a + b + c) + ' ' + f(-d);
    var dp = 'M ' + f(w - p) + ' 0 ' + tr + ' L ' + f(w) + ' ' + f(hh - p) + ' ' + br +
      ' L ' + f(p) + ' ' + f(hh) + ' ' + bl + ' L 0 ' + f(p) + ' ' + tl + ' Z';
    return { d: dp, ky: ky };
  }

  function shape(x, y, w, h, rx, ry, fill, smoothing, extra) {
    var t = squirclePath(w, h, rx, ry, smoothing);
    return '<g transform="translate(' + f(x) + ' ' + f(y) + ') scale(1 ' + f(t.ky) + ')">' +
      '<path d="' + t.d + '" fill="' + fill + '"' + (extra || '') + '/></g>';
  }

  /**
   * 按参数生成整套雀魂 SVG。
   * @param {object} overrides 覆盖 defaults 的细节参数（可只传要改的项）
   * @returns {object} { tiles: {key: svg}, back: svg }
   */
  function build(overrides) {
    var p = {};
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) p[k] = DEFAULTS[k];
    if (overrides) for (var o in overrides) if (Object.prototype.hasOwnProperty.call(overrides, o)) p[o] = overrides[o];

    var R = Number(p.outerR);
    var SM = Number(p.smoothing);
    var TOP = Number(p.topScale);
    var PS = Number(p.patternScale);
    var PX = Number(p.patternX);
    var PDY = Number(p.patternDy);
    var SHADOW = Number(p.shadowPx);
    var SHADOW_OP = Number(p.shadowOpacity);
    var EDGE = p.edge, LIGHT = p.light, FACE = p.face, BACK_HI = p.backHi;

    var topY = function (y) { return y <= 1 ? y : 1 + (y - 1) * TOP; };

    function faceFrame() {
      var yTone = topY(4), yLight = topY(5), yFace = topY(11);
      return (
        shape(0, 0, 80, 129, R, R, EDGE, SM) +
        shape(1, 1, 78, 127, R - 1, R - 1, '{{TONE2}}', SM) +
        shape(1, yTone, 78, 128 - yTone, R - 1, R - 1, '{{TONE}}', SM) +
        shape(1, yLight, 78, 128 - yLight, R - 1, R - 1, LIGHT, SM) +
        shape(2, yFace, 76, 127 - yFace, R - 2, R - 2, FACE, SM)
      );
    }

    function backFrame() {
      var yDeep = topY(5), yHi1 = topY(12), yHi2 = topY(13), yBody = topY(14);
      return (
        shape(0, 0, 80, 129, R, R, EDGE, SM) +
        shape(1, 1, 78, 127, R - 1, R - 1, BACK_HI, SM) +
        shape(1, yDeep, 78, 128 - yDeep, R - 1, R - 1, '{{DEEP}}', SM) +
        shape(2, yHi1, 76, 127 - yHi1, R - 2, R - 2, '{{HI1}}', SM) +
        shape(3, yHi2, 74, 126 - yHi2, R - 3, R - 3, '{{HI2}}', SM) +
        shape(4, yBody, 72, 125 - yBody, R - 3.5, R - 3.5, 'url(#mjGrad)', SM, ' data-theme-body="1"')
      );
    }

    // 图案阴影 filter #mjPattern（只作用于图案，不影响牌框/白底）：
    //  1) 白色浮雕阴影：白色剪影下移，垫在图案下方（SHADOW=0 时省略）；
    //  2) 半透明黑内阴影：图案 alpha 减去「模糊+偏移后的 alpha」得内边缘带，裁黑色叠在图案上（INSET_OP=0 时省略）。
    // 两层都作用在 scale(4) 的 group 内，偏移/模糊会被放大 4 倍。
    var shadowDy = SHADOW / 4;
    var INSET_OP = Number(p.insetOpacity), INSET_B = Number(p.insetBlur), INSET_DY = Number(p.insetDy);
    var hasFilter = SHADOW > 0 || INSET_OP > 0;
    var head =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 129">' +
      '<defs><linearGradient id="mjGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="{{MAIN_TOP}}"/>' +
      '<stop offset="1" stop-color="{{MAIN_BOT}}"/>' +
      '</linearGradient>' +
      (hasFilter
        ? '<filter id="mjPattern" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">' +
          // 白浮雕阴影（垫底）。forge 成品白阴影 opacity 固定 1，故默认仍写 1 保证逐字节一致；
          // 但参数面板允许调 shadowOpacity（仅当用户改它时才与 forge 成品不同，属预期）。
          (SHADOW > 0
            ? '<feFlood flood-color="#ffffff" flood-opacity="' + String(SHADOW_OP) + '" result="w"/>' +
              '<feComposite in="w" in2="SourceAlpha" operator="in" result="sil"/>' +
              '<feOffset in="sil" dx="0" dy="' + f(shadowDy) + '" result="sh"/>'
            : '') +
          // 半透明黑内阴影（叠在图案上）
          (INSET_OP > 0
            ? '<feGaussianBlur in="SourceAlpha" stdDeviation="' + String(INSET_B) + '" result="ib"/>' +
              '<feOffset in="ib" dx="0" dy="' + String(INSET_DY) + '" result="io"/>' +
              '<feComposite in="SourceAlpha" in2="io" operator="out" result="iedge"/>' +
              '<feFlood flood-color="#000000" flood-opacity="' + String(INSET_OP) + '" result="icol"/>' +
              '<feComposite in="icol" in2="iedge" operator="in" result="ishadow"/>'
            : '') +
          // 合成：白阴影 → 原图案 → 黑内阴影
          '<feMerge>' +
          (SHADOW > 0 ? '<feMergeNode in="sh"/>' : '') +
          '<feMergeNode in="SourceGraphic"/>' +
          (INSET_OP > 0 ? '<feMergeNode in="ishadow"/>' : '') +
          '</feMerge>' +
          '</filter>'
        : '') +
      '</defs>';

    // 图案垂直居中：以 1p 圆形（viewBox 中心 y=12.975）校对，落在白面几何中心。
    var FACE_BOTTOM = 127, PATTERN_CY = 12.975;
    var patternDy = (topY(11) + FACE_BOTTOM) / 2 - PATTERN_CY * PS + PDY;
    var patternFilter = hasFilter ? ' filter="url(#mjPattern)"' : '';

    function faceTile(pattern) {
      return head + faceFrame() +
        '<g transform="translate(' + String(PX) + ' ' + f(patternDy) + ') scale(' + String(PS) + ' ' + String(PS) + ')"' + patternFilter + '>' +
        pattern + '</g></svg>';
    }
    function backTile() {
      return head + backFrame() + '</svg>';
    }

    var patterns = DATA.patterns || {};
    var keys = DATA.keys || Object.keys(patterns);
    var tiles = {};
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      tiles[key] = faceTile(patterns[key] || '');
    }
    return { tiles: tiles, back: backTile() };
  }

  global.MajsoulBuilder = {
    defaults: DEFAULTS,
    build: build
  };
})(window);
