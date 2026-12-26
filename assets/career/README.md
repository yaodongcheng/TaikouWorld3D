# 太阁世界 · 和纸与书衣

角色、章名、故事和数值保持可排版。所有素材均留空，不含游戏字体、人物、剧本正文或第三方图集。项目预览在剧本选择、剧本说明、角色选择、基本信息、城门传话、评定、名册、主命与差事页中试用这一组。职业图标沿用原有素材，能力条复用和纸轨道与填充，技能图形由 `src/web/career/map.js` 单独绘制。

[项目美术设计语言](../../docs/design/VISUAL-LANGUAGE.md) · [行旅与自由移动](../../docs/design/career.md#行旅与自由移动)。大地图以折页和书衣区分任务、个人信息与时令。战斗只取书衣、笔触和包边，沿用道馆图标与架势轮。

## 使用场合

| 图块名 | 用法 |
| --- | --- |
| folio / cloth | 线装和纸、青海波书衣。左侧预留装订，页脚让给山水。长文用墨字，书衣用象牙白。 |
| normal / focus / pressed / disabled | 纸签按钮。选中时变靛并露出箭羽，按下时收暗。禁用需同时关闭交互。 |
| label / turner | 题签、翻页底。翻页箭头独立绘制，便于调整点击区域。 |
| sumi / gofun | 浅纸上用靛色选项条，靛布上用浅色选项条。 |
| memo | 列传和书信。折口在右下角，避开文字。 |
| card / chosen | 人物札、选中札。焦点札上提，夹签留在右上。 |
| tab / tab-on / tab-muted | 页签的普通、当前与不可用状态。 |
| prev / book / brush / check / leaf / wheel | 翻页、开卷、笔、确认、合册与设定。深底选同名带 -ivory 的版本。下一页将 prev 水平镜像。 |
| rule / rule-light / track / fill / stitch | 深浅分隔线、能力条底与笔触填充、装订布条。 |

## 切片

图集尺寸 2048 × 1536。washi.json 中 frames 的每项为逻辑名称与像素矩形。左上角为原点，x 向右，y 向下，w 和 h 为宽高。可伸缩图块附 slice，顺序是上、右、下、左，单位为原图像素。保留角部和折口，大幅改变长宽比时按九宫格拉伸。面板、腰封、笔触与图标建议按标称比例取样。Web 预览以同名 CSS 变量 --wa-图块名 直接读取整图矩形。

## 重建

游戏使用 washi.webp 与 washi.json。透明 PNG 原图、独立图块和配字样张放在评审包内，运行时不加载。项目内用启用 WebGL 2 的浏览器打开 tools/washi-atlas.html 导出资源。tools/washi-atlas.js 负责轮廓、纤维、装订、松岸与帆影的绘制。src/web/career/volume.js 提供和实时书页共用的纸张着色。更新 assets/career 下的两份资源后，运行 npm run build -- --career。打开 dist/career.html，核对剧本、角色和列传的焦点、按下态与不同字号。
