# 麻将牌图形素材库

> 仓库名：`mahjong_graphic`（GitHub / Gitee 同名）。本项目整理日本麻将牌的 SVG 矢量图与 PNG 位图，并提供纯本地的在线换色工具。

广告1：我做的麻将地图 [雀士远征踢馆指南](https://r-mj.com/)  
广告2：线下段位场 [雀庄公式战](https://rate.r-mj.com/)

![总览预览](preview.png)
![雀魂紫色配色牌面](PNG%20%E4%BD%8D%E5%9B%BE/%E9%9B%80%E9%AD%82%E6%A0%B7%E5%BC%8F/%E7%B4%AB%E8%89%B2/mjui.png)
![雀魂黑色配色牌面](PNG%20%E4%BD%8D%E5%9B%BE/%E9%9B%80%E9%AD%82%E6%A0%B7%E5%BC%8F/%E9%BB%91%E8%89%B2/mjui.png)

[GitHub 原始仓库](https://github.com/lietxia/mahjong_graphic)  
[Gitee 国内仓库](https://gitee.com/lietxia_admin/mahjong_graphic)  

下载方式：  
[GitHub 下载](https://github.com/lietxia/mahjong_graphic/archive/refs/heads/main.zip)  
[【推荐】ghproxy 镜像 GitHub](https://ghproxy.com/https://github.com/lietxia/mahjong_graphic/archive/refs/heads/main.zip)  
[Gitee 下载](https://gitee.com/lietxia_admin/mahjong_graphic/repository/archive/main.zip)  
[百度网盘 提取码: 5k5z](https://pan.baidu.com/s/1QgwsDtkfuwg1xDq7KzQwrQ?pwd=5k5z)

---

## 目录结构

```
mahjong_graphic/
├─ PNG 位图/
│  ├─ 扁平风格/                          # 矢量源生成，380×520，含「样式2」变体
│  ├─ 透明背景/
│  │  └─ 固定尺寸/                       # 矢量源生成，380×520，透明底
│  ├─ 雀魂样式/                          # 12 种配色截图（蓝/青/暗/绿/橙/粉/紫/红/玫红/黄/新人/黑）
│  └─ 默认风格/
│     ├─ 其他/                           # 单牌、组合牌、副露标记等
│     ├─ 杠/                             # 竖放杠牌
│     ├─ 横/                             # 横放牌
│     ├─ 竖/                             # 竖放牌
│     └─ 背面/                           # 牌背
├─ SVG 矢量图/
│  ├─ 带背景/                            # 45 张：牌面 + 灰色边框 + 白底
│  ├─ 透明/                              # 44 张：仅图案，可自由换底色；白牌无图案故无 5z
│  └─ *.ai                               # Adobe Illustrator 源文件
├─ tools/                                # 工具脚本（代码目录，保留英文命名）
│  ├─ svg2png/                           # SVG → 固定尺寸 PNG 批量生成脚本
│  └─ custom-background/                 # 自定义牌面背景色工具（浏览器 Canvas，多风格）
├─ preview.png
└─ readme.md
```

> **素材目录名全部使用纯中文**，见名知意、不再夹带英文；`tools/` 是代码目录，保留英文原名。
> 牌面相关命名沿革（历史更名记录）：
>
> | 更早的旧路径/文件名 | 现路径/文件名 |
> | --- | --- |
> | `Vectors 矢量图/` | `SVG 矢量图/` |
> | `SVG/` | `SVG 矢量图/带背景/` |
> | `SVG(透明背景 Transparent background)/` | `SVG 矢量图/透明/` |
> | `800px宽 weight 800px/`（weight 为 width 笔误） | `PNG 位图/透明背景/固定尺寸/` |
> | `扁平风格 Flat/` `雀魂样式 Majsoul/` `默认风格 Default/` 等 | 去掉英文后缀，如 `扁平风格/` `雀魂样式/` `默认风格/` |
> | 配色目录 `black/` `blue/` … | 纯中文，如 `黑色/` `蓝色/` … |
> | `style2`（`样式2 Style 2`） | `样式2/` |
> | `zu.svg` / `zu.png` | `zhu.svg` / `zhu.png` |

## 固定尺寸 PNG

所有 SVG 的 `viewBox` 都统一为 `0 0 19 26`（宽高比 19:26）。过去手工导出的 PNG 出现
271/272 像素宽度混用、359/360 像素高度混用、比例与矢量源不一致的问题。现在统一使用
**380 × 520**（19:26 的 20 倍）重新栅格化：

- `PNG 位图/扁平风格/` —— 由 `SVG 矢量图/带背景/` 生成
- `PNG 位图/透明背景/固定尺寸/` —— 由 `SVG 矢量图/透明/` 生成
- 这两个目录中所有 PNG（含无法从 SVG 生成的旧变体与牌背）都已归一化到 380×520，
  旧图采用等比 contain + 透明留白，不会拉伸变形。

渲染方案：使用 [sharp](https://sharp.pixelplumbing.com/)（libvips + librsvg），
按显式像素尺寸输出，避免 ImageMagick 内置渲染器对 CSS 样式支持不一致的问题；
也避免已停止维护的 `svg2png`（依赖 PhantomJS）。重新生成：

```bash
cd tools/svg2png
npm install
npm run generate          # 输出 380×520
TILE_WIDTH=800 npm run generate   # 自定义宽度，高度按 19:26 自动计算
npm run verify            # 校验目录内所有 PNG 尺寸一致
```

> `PNG 位图/雀魂样式/` 与 `PNG 位图/默认风格/` 是游戏截图/其他来源素材，
> 并非由本仓库 SVG 生成；同目录内尺寸差异来自单牌、横竖牌、杠牌和组合牌的不同用途，
> 保留原始尺寸以免破坏语义。

## 牌名规则

| 后缀 | 含义 | 示例 |
| --- | --- | --- |
| `m` | 万子 | `1m` 一万，`5m` 五万 |
| `p` | 筒子 | `1p` 一筒，`5p` 五筒 |
| `s` | 索子 | `1s` 一索，`5s` 五索 |
| `z` | 字牌 | `1z` 东、`2z` 南、`3z` 西、`4z` 北、`5z` 白、`6z` 发、`7z` 中 |
| `0m/0p/0s` | 赤牌（红五） | `0m` 赤五万 |

日本麻将的「白」（`5z`）**牌面没有任何图案**，只有底色与边框。因此
`SVG 矢量图/透明/`（只存图案）里没有 `5z.svg`；换色工具会为它补一张空白牌，
生成的 `5z.png` 是纯底色牌面，这是正确的，不是漏图。

花牌使用拼音：`chun` 春、`xia` 夏、`qiu` 秋、`dong` 冬、`mei` 梅、`lan` 兰、
**`zhu` 竹**、`ju` 菊。旧文件名 `zu`（误把「竹」拼成 zu）已全部更正为 `zhu`。

## 自定义牌面背景色

双击打开 `tools/custom-background/index.html` 即可使用（纯本地、无需服务器）：

- **5 种风格**（下拉全中文）：扁平风格、默认风格·竖 / 横 / 杠、雀魂，全部由 SVG 绘制，不依赖位图拼接；
- 普通风格：取色器或输入十六进制颜色，换**牌面底色**（含空白 `5z`）；预设经典象牙 / 紫 / 墨黑 / 蓝等配色；仅扁平风格可开关灰色边框；
- 雀魂风格：只有**一个**「雀魂」选项，选中后在【预设】里点任意色块（12 主题主色：蓝 / 青 / 暗 / 绿 / 橙 / 粉 / 紫 / 红 / 玫红 / 黄 / 新人 / 黑）即可**动态换主题色**（牌背底色 + 牌面顶部色带联动，白牌面与图案保持不变）；也可用取色器/输入任意颜色，主题色按 HSL 偏移自动推导各层。牌框/牌背按原 PNG 逐像素采样用 SVG 重建：牌背是「深灰外框 + 主题深蓝底框 + 顶部浅灰高光 + 内圈两级高光 + 内缩渐变主体」，渐变块四周留深蓝框带（不是铺满）；顶部浅灰高光是层叠卡片式（浅灰全高圆角矩形 + 深蓝层从 y5 覆盖，只露 y1-4 弧形边，不能用独立矮矩形否则圆角被压扁成直条）；最外层圆角 squircle R=10；**顶部装饰区高度放大 1.3 倍**（`TOP_SCALE=1.3`：各层起点按 `topY()` 相对顶边放大偏移、底边与圆角半径均不变，牌面蓝+灰带 y1-10→y1-14、牌背浅灰+深蓝带 y1-11→y1-15.3）；牌面图案**等比缩放**（`scale(4,4)`，保持 19:26 长宽比，不拉伸变形），并以 1p 圆形（viewBox 内容中心 y=12.975）校对**垂直居中**于白牌面：`translateY=(topY(11)+127)/2-12.975*4`=18.6，圆中心 70.5 恰等于白面中心 70.5，上下留白相等；图案**正下方带白色浮雕阴影**（SVG `feFlood` 白→`feComposite` 按图案 alpha 裁白色剪影→`feOffset` 下移→`feMerge` 垫底，白影距离牌面 1.5px，即 `PATTERN_SHADOW_DY=0.375` 经 scale(4) 放大）；图案自身还带**半透明黑色内阴影**（只作用于图案、不影响牌框与白底：`SourceAlpha` 减去「模糊+下偏移后的 alpha」得内边缘带 → `feFlood(#000000, opacity)` 裁进去 → `feMerge` 叠在图案上；`INSET_OPACITY=0.5` / `INSET_BLUR=0.3` / `INSET_DY=0.4`）；
- **图案配色（所有风格通用）**：「图案配色」面板可替换中间麻将图案的 5 种原色——深绿 `#005529`（索子/发/花牌）、深红 `#881c21`（数牌/中/花牌）、深蓝 `#011833`（筒子）、大红 `#ca2a20`（赤宝牌 0m/0p/0s）、黑 `#231815`（万子/风牌）；做法是在原始图案 SVG 上精准替换 `fill`，外框与牌面底色不受影响。内置原色 / 单色墨黑 / 海军蓝 / 玫瑰红 4 套方案，改色实时重绘并写入 URL 的 `pc` 段（如 `&pc=navy:%23ff0000`）；
- **SVG 导出**：「单张格式」可切 PNG / SVG，点击牌按所选格式下载；「下载全部 SVG（ZIP）」批量导出。导出的 SVG 已把主题色与图案配色**烘焙进矢量**（无 `{{TOKEN}}` 占位符），雀魂按 272:389 用外层 svg + 居中 `g` 做等比 contain（与 PNG 一致、左右透明边），其他风格在根 svg 写入 width/height；PNG 与 SVG 共用同一条渲染链 `prepareSvg`，颜色完全一致；
- 点击任意牌下载单张 PNG（或按所选格式），或一键导出该风格全部 PNG / SVG 的 ZIP（雀魂含 37 牌面 + 1 牌背）；导出 PNG 都是**透明底**（圆角外 alpha=0），页面预览同样不设任何背景、保持透明，透明区域会透出页面底色；
- 导出宽度可**自定义**：直接输入任意像素值（16–4096，高度按当前风格比例自动计算并四舍五入），另有 190 / 380 / 800 px 三个快捷按钮；扁平比例 19:26、默认风格竖 272:389、横 360:301、杠 360:569；雀魂导出比例统一为默认竖牌 272:389，但牌形按原始 80:129 **等比 contain 居中**、左右留透明边不拉伸；
- **雀魂细节参数化（实时调节）**：选中雀魂后展开「雀魂细节参数」面板，12 项参数拖动即**实时重建整副 SVG 并重绘全部牌面**，无需改代码重跑构建：外框圆角 `outerR`、圆角平滑度 `smoothing`、顶部倍率 `topScale`、图案缩放 `patternScale`、图案水平/垂直位置 `patternX`/`patternDy`、白浮雕阴影距离/浓度 `shadowPx`/`shadowOpacity`、**黑色内阴影浓度/范围/偏移 `insetOpacity`/`insetBlur`/`insetDy`**（只作用于中间图案，`insetOpacity=0` 关闭），以及外边 `edge` / 高光灰带 `light` / 牌面底色 `face` / 牌背顶光 `backHi` 四个颜色项。图案垂直居中会随 `topScale` / `patternScale` 自动重算（`patternDy` 为额外微调），白影 `shadowPx=0` 即关闭。面板底部可「恢复默认」「复制参数链接」「复制参数 JSON」；任何参数改动会写进 URL 的 `mj` 段（如 `?style=majsoul&mj=outerR:15,topScale:1.8`），打开该链接即可复现同一套样式。默认值与构建脚本生成的成品 SVG **逐字节一致**（已验证 37 张牌面 + 牌背）；
- 支持链接参数，例如 `index.html?style=default-vertical&color=%23e9dcc3&width=800&border=0`；雀魂用单一风格 `?style=majsoul&color=%23ba244b`，叠加细节参数用 `&mj=outerR:15,topScale:1.8`，叠加图案换色用 `&pc=navy:%23ff0000,green:%2300ff00`。

数据来源：`build-styles.mjs` 读取 `SVG 矢量图/透明/` 的图案（把 CSS class 解析成内联
`fill` 避免串色），再用 SVG 绘制默认风格的立体外框：深蓝顶边 + 灰色边框 + 可换色牌面。
牌面矩形带 `data-face="1"`，换色时只改它的 `fill`，外框与字/图案保持原色。
横牌把竖牌内容旋转 90° 放到 360×301 画框；杠牌是两张横牌上下叠放到 360×569 画框。
外框按原图像素还原（272×389 竖牌中轴实测：顶 `edge 0-2 / navy 4-17 / light 18-32 / gray 33-35 / face 37 起`，底 `face 到 380 / gray 381-384 / edge 385-388`）：深蓝 `#182446` 只在顶部一条带，五层（最外深灰 `#646a6c` / 深蓝 / 浅灰 `#bcbcbc` / 灰框 `#aaa9aa` / 牌面）垂直错位叠放，**每层上边界错位、下边界都延伸到画布底，只有内缩三层的底部留 4px**（否则最外层深灰会丢掉底部边缘）。

**所有圆角统一用 squircle 视觉圆角（G2 曲率连续，iOS 图标 / Figma Corner Smoothing 风格）**，不用 SVG `rect rx/ry` 的普通圆弧——后者是 G1 相切，曲率在直线/圆弧接点从 0 突变到 `1/r`，肉眼会觉得"突然开始拐弯"的生硬感。算法移植自 [figma-squircle v1.1.0](https://www.npmjs.com/package/figma-squircle)（MIT）：每角用「三次贝塞尔 + 一小段圆弧」拼成，曲率从直线端到角平滑爬升再回落。`cornerSmoothing` 分两档：**外框（默认风格竖/横/杠四层）用 0.6**，这是 iOS 视觉圆角的关键——四角饱满、曲率连续渐变；早先误用 0.15 会退化成接近普通圆弧、看着"扁、生硬"，已修正。**牌面单独用 0.15**：牌面是近正方形的大色块，0.6 会把它四角白色区域吃掉 7-10px，0.15 才能让白色占据位置贴合原图。外框统一用固定半径的**正圆角**（`rx=ry`，不做纵向拉伸；早先 `rx=33 ry=42` 配合 `scale(1,ky)` 纵向拉长 1.27 倍，观感是"扁椭圆角"，已弃用）：最外层 `rx=ry=39`、内缩三层 `rx=ry=36`、牌面 `rx=ry=30`，竖/横/杠三种风格共用同一套，与原图竖牌左上角轮廓逐点拟合平均偏差 0.61px。扁平风格同理：牌面用 squircle（半径 1.88），灰色边框是外/内两条 squircle path 以 `fill-rule="evenodd"` 挖空成的细环。四层同形错位保证转角处同心贴合；不要用矩形色带画高光，否则转角会变成直角。

扁平风格的灰色边框不是 `rect` 的 `stroke` 描边（那会在四角形成实心粗块、角度也不对），而是由外圈 + 内圈两条 squircle path 以 `fill-rule="evenodd"` 挖空成的**细环形 path**（外圈顺时针 + 内圈逆时针），`tile-colorizer.js` 把它叠在牌面之上，因此细线宽度与四角弧度和原图一致。
日本麻将的「白」没有图案，因此各风格的 `5z` 都是纯色空白牌。

如果修改了矢量图素材，需要重新内嵌数据：

```bash
cd tools/custom-background
node build-data.mjs    # 透明 SVG -> tiles-data.js（含补上的空白 5z）
node build-styles.mjs  # 透明 SVG + 立体外框 -> styles-data.js
node build-majsoul.mjs # 透明 SVG + 雀魂牌框/牌背 -> majsoul-data.js + majsoul-patterns.js
```

`build-majsoul.mjs` 同时产出两份：`majsoul-data.js` 是默认参数下的成品 SVG（首屏直接用、也是参数化的比对基准）；
`majsoul-patterns.js` 是纯图案 + 默认参数数据，供浏览器端 `majsoul-builder.js` 实时重建。改了矢量素材后两个都要重生成。

**在线改色复用：** 渲染逻辑集中在 `tools/custom-background/tile-colorizer.js`，
基于浏览器 Canvas，暴露 `window.TileColorizer`：

- `applyBackground(svg, color, { border })` —— 替换 `data-face` 牌面 fill，或给透明 SVG 加牌面底色；
- `applyMajsoulTheme(svg, color)` / `majsoulTheme(color)` —— 雀魂主题色：从主色按 HSL 偏移推导深框/高光/渐变各层并替换占位符（牌面白底与图案不变）；
- `PATTERN_COLORS` —— 5 种图案原色的语义常量（`green` / `darkred` / `navy` / `red` / `black`，各带 `label` 与 `from`）；
- `recolorPatterns(svg, map)` —— 在原始图案 SVG 上替换这 5 种 `fill`，`map` 如 `{ navy:'#ff0000' }`，不改外框/白底；
- `drawTile(canvas, svg, { color, border, width, height, themeColor, contain, patternColors })` —— 唯一的 PNG 渲染入口（纯 SVG）；传 `themeColor` 走雀魂主题分支，`contain` 让牌按 viewBox 原始比例等比居中不拉伸，`patternColors` 替换中间图案颜色；
- `prepareSvg(svg, options)` / `renderTileSvg(svg, options)` —— 生成最终 SVG 字符串（含图案换色 + 主题色/牌面底色），后者按导出尺寸写 width/height 并处理 contain；PNG 与 SVG 共用 `prepareSvg`，颜色一致；
- `canvasToBlob(canvas)` / `tileToDataUrl(svg, options)` —— 导出 PNG；`svgToBlob(svg)` —— 导出 SVG 的 Blob（`image/svg+xml`）；
- `buildZip(files)` —— 无依赖的批量打包；
- `heightForWidth(width, aspect)` —— 按风格比例算高度（不传 aspect 则按 19:26）。

另有一个**雀魂运行时生成器** `tools/custom-background/majsoul-builder.js`，同样暴露全局对象
`window.MajsoulBuilder`（传统脚本，`file://` 可直接用）：

- `MajsoulBuilder.build(overrides)` —— 按参数对象重建整套雀魂 SVG，返回 `{ tiles, back }`；`overrides` 可只传要改的键，其余取 `MJ_MAJSOUL_PATTERNS.defaults`；传空对象时输出与 `majsoul-data.js` 成品逐字节一致。参数见上面「雀魂细节参数化」一节。
- `MajsoulBuilder.defaults` —— 默认参数对象。

在线页面把 `drawTile` 与 `MajsoulBuilder.build` 组合即可实现「改参数 → 重生成 SVG → 重新渲染」。
以上文件都是传统脚本（非 ES module），`file://` 下可直接运行；在线页面用
`<script src="tile-colorizer.js"></script>`、`majsoul-patterns.js`、`majsoul-builder.js` 引入即可共用同一套渲染结果。

## 素材来源与许可

部分图形来自于【一点麻将】  
（一万至九万、东南西北白发中，其中一种一索，其中一种一筒）  
https://github.com/SyaoranHinata/I.Mahjong  
一点麻将是用 GL-MahjongTile 修改的

贴吧里
https://tieba.baidu.com/p/4098240522
和
https://tieba.baidu.com/p/4098238310
都是我发的贴子

# 许可
本字型檔案採用「M+字型授權條款」釋出。如下：

```
這些字型爲自由軟件，您可以自由使用、複製和分發它。不論是否修改過它，不論作爲商業使用還是作爲非商業性使用，都是許可的。 我們按照這些字型的「現狀」釋出它們，然而我們並無責任確保這一點。

These fonts are free softwares. Unlimited permission is granted to use, copy, and distribute it, with or without modification, either commercially and noncommercially. THESE FONTS ARE PROVIDED "AS IS" WITHOUT WARRANTY.

これらのフォントはフリー（自由な）ソフトウエアです。 あらゆる改変の有無に関わらず、また商業的な利用であっても、自由にご利用、複製、再配布することができますが、全て無保証とさせていただきます。
```
