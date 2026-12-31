# 太阁世界 · Taikou3d

**目标是任意时代、任意主君、任意角色都能代入。** 两场战役和八条人物经历用来检验这个目标。详见[换人和换时代的对照](docs/design/PLAYER-EXPERIENCE.md#任意人物怎样代入)。

**[最高开发纲领](docs/design/README.md#最高开发纲领)　先明确一段经历，再用实机验证。** [两场事件的八条人物路线](docs/design/EVENTS-01.md) · [38 张 UI 原图与人物操作](docs/design/atlas/EVENTS-01-UI.md) · [两场事件的分段体验图](docs/design/PLAYER-EXPERIENCE.md) · [开发顺序与逐段验收](docs/design/CORE-IMPLEMENTATION-PLAN.md#从体验图到实玩)

**新会话先读 [玩家视角与玩法验收](docs/design/README.md#玩家视角与玩法验收)**。玩家对当前尾张试玩的概括是「和士兵对话，进去打三个杂兵，然后就没了」。两场事件的完整体验均未通过验收。[当前进度](docs/PROGRESS.md)分开记录玩家经历和后台实现。

**[当前进度](docs/PROGRESS.md) · [新会话入口](AGENTS.md) · [能力登记](docs/registry.json)**　先运行 `npm run project`，用 `npm run project -- plan` 查[原型与交互整合顺序](docs/ARCHITECTURE.md#技术原型与交互整合顺序)，用 `npm run project -- impact` 查改动影响。`node tools/project.mjs find 军令` 或 `node tools/project.mjs find C01` 查实际调用、素材、证据和关闭条件。登记检查随 `npm run test:core` 执行。现有成品可用 `npm run audit:orders` 核对普通玩家召回路径。

**[玩家开局](docs/design/PLAYER-EXPERIENCE.md#从开卷到接手人物)**　从桌上书封选择剧本，读章介绍，选择人物，核对详情后直接开始。有可读进度时另可续玩或载入。

**[已废弃的启动台](docs/design/README.md#已废弃方案)**　尾张一日地图直进战场及事件簿直选只用于[原型技术回归](docs/design/OWARI-OPENING.md)。现存开发预览可能仍出现该页，禁止拿它演示玩家开局。局内接战、人物所知、战报、场景与名册回写仍按[实施计划](docs/design/CORE-IMPLEMENTATION-PLAN.md)单独核查。

[工程结构和现有例外](docs/ARCHITECTURE.md) · **[个人战斗模块](src/combat/README.md)**　[尾张个人战斗未通过接入验收](docs/COMBAT-AUDIT.md)，移动格挡异常已修复，攻防反馈仍待核验。`npm run test:combat` 检查既有用例，`node tools/audit-combat.mjs` 复核目标包与未关闭项。

**新会话必读**　[工程约定](AGENTS.md) · [顶层设计与文档规则](docs/design/README.md) · [世界仿真技术约定](docs/design/SIMULATION.md) · [项目进度](docs/PROGRESS.md)。[历史引导与开发计划](docs/design/HISTORY-PLAN.md)从 1560 年尾张开始。设计文档不代表实装进度。

**[核心玩法讨论 · 桶狭间与本能寺](docs/design/TWO-BATTLES.md)**　两场示范事件已选定。人物路线、规则、数据和制作次序均待讨论。

**[GitHub 源码基线与恢复说明](docs/GIT-MAINTENANCE.md)**　新检出可用 Node.js 22.14+ 和 npm 运行下列核心测试，覆盖战斗规则、城镇通路、水岸和书页几何。引擎及资源工具的离线代码包随锁文件提供。

```sh
npm ci --offline --ignore-scripts --no-fund --no-audit
npm run test:core
```

下方演示、截图与部分评审链接仅在有本机资料的工作区可用。完整预览另需恢复图录、地图、文本、材质和动作等输入。GitHub 不含游戏成品。新会话先读 [AGENTS.md](AGENTS.md) 和[当前进度](docs/PROGRESS.md)。

**[城镇生成交接 · Astra](docs/design/ASTRA-TOWN-HANDOFF.md)**　地块和空间查询已部分接回，内容见 [建筑锁](architecture.lock.json)。以下场景保留作实走与对照。

**[清洲堀桥与谷地 · 拖动对照](docs/art/kiyosu-1560/kit-02/index.html)**　[实机路线、史料与四人战报](docs/art/kiyosu-1560/kit-02/README.md) · [清洲步行](dist/sortie.html?walk=kiyosu) · [谷地步行](dist/sortie.html?walk=valley)。城门、水岸与三段缓坡已能实走，仍在向洛东品质迭代。

**[清洲与谷地 · 建筑拼装第一次实走](docs/art/kiyosu-1560/kit-01/README.md)**　打开[可玩预览](dist/sortie.html)，在人物下方选「步行 · 清洲城町」或「步行 · 谷地街区」。V 切换人眼和跟随，T 俯视。街区预览构建用 `npm run build -- --sortie`。


**[游戏顶层设计《太阁世界》](docs/design/README.md)** · [项目进度、验收状态与 Astra 能力分工](docs/PROGRESS.md) · [道馆战斗改动与逐帧回放](labs/elements/COMBAT-PASS.md)

**[项目美术设计语言 · 从古书走进战国](docs/design/VISUAL-LANGUAGE.md)**　后续界面、场景、镜头与交互的共同依据，含清洲篇设计沿革与评审方法。

**[独立游戏总案 · 战役与人物篇](docs/design/TAIKOU-WORLD.md)**　玩家代入历史人物，亲自交锋、带兵，经历战役转折。战间通过修业、人际与评定改变下一战的身份和选择。总案为设计提案，实装与验收看项目进度。城镇图录仍是主工程的默认预览。

[清洲生涯本机评审](docs/design/career.md)采用主角选择 B 版，运行 `npm run build -- --career` 后打开 `dist/career.html`。早期全流程提案已停用。[历史交互稿与构建说明](docs/design/visit.md)仅供追溯。

[战场试验](labs/README.md) · [打开《阵前》和《烬关》](labs/index.html)　两个场景独立构建，仅供本机开发。

[剑术道馆与兵器研习](labs/elements/README.md) · [近期进展与验证](docs/ui/night-raid/DESIGN.md#近期进展与验证) · [锁镰重做总结与交接](docs/ui/night-raid/KAMA-HANDOFF.md)。道馆在 `labs/elements` 独立构建。本机版已支持常规装备七种兵器和本地自动存档。锁镰中段待机已通过玩家验收，198 条动作已配齐独立武器轨道，移动惯性和链身命中已接入常规道馆。

**道馆音效 · 本机原型**　七种兵器已按动作播放破风声，命中、格挡和破防跟随实际交手。新增木板脚步、翻滚、落地和受击反馈。可先听 [11.2 秒七兵器对比](labs/elements/dojo-local/nioh/seven.wav)，再用[新版切磋](labs/elements/candidate/kenjutsu.html)和[旧音效对照](labs/elements/candidate/kenjutsu-classic.html)实测。后续动作与声音优先查[《仁王 1》本机参考库与选源记录](labs/elements/SOUND.md)。第三方素材仅供本机研究和原型验证。

现有 release/index.html 是启用品控前留下的旧预览，未通过新标准。开发浏览使用 dist/index.html。只有成功执行带 QC 的发布命令后，才可复制 release 交付。玩家端只需支持 WebGL 2 的浏览器。

## 大地图开发预览

**清洲町 206 · 可步行街区**　[从南口进入](dist/kiyosu.html)。普通大地图点清洲町再点「进入清洲町」。拖动转向，Shift 快走，T 俯视，R 回南口，Esc 回大地图。仅 206 切换到街区，其他据点沿用图录。构建世界预览需要 labs/elements 的 Three r188 离线安装，同目录保留 kiyosu.html。详见[街区实测](docs/art/kiyosu-1560/town/WALK.md)。

**V18 · [清洲城町同览](dist/world.html#kiyosu)**　也可从舆图选「清洲城町」。上坡看旗门、土垒和主院，下坡看柳井、板屋、田畦和市摊。点模型分别看城或町，按 H 隐藏界面，右拖绕看。按 F 回焦，按 M 骑马。清洲城仍接 Town 图录，清洲町进入步行街区。主角和马沿用本机研究包。缺少 `labs/elements/ninja.local.json` 时沿用简化旅人和程序材质。详见[大地图实测记录](docs/worldmap/ACCEPTANCE.md)。

首次恢复主工程按上文锁包离线安装。先运行 `npm run build` 生成 Town，再运行 `npm run build -- --world` 生成大地图。将 world.html、kiyosu.html、index.html 保留在同一个 dist 目录。打开 `dist/world.html` 默认俯瞰尾张。点击名旗只在底栏选中据点。点到地图上的据点模型，左侧展开说明和操作，右侧显示实时特写。可收起说明、环绕、俯瞰、筑造、前往或进入。点“离开”或按 Esc 回到原视角。已完工规模仅在本机浏览器保存。进入 206 加载 `kiyosu.html`，其他据点加载 `index.html`，点上方“返回大地图”回到原镜头。详见[沙盘据点说明](docs/worldmap/SETTLEMENTS.md)。

可选本机 HTTP 分包试验用 `npm run build -- --world-split`，保留同目录 `index.html` 和 `world-tiles/`。在项目根目录用 `python -I -B -m http.server 8080 --bind 127.0.0.1 --directory dist`，打开 [本机地形分包版](http://127.0.0.1:8080/world-split.html#kiyosu)。默认 2×2 页，`?lite=0` 在支持 4320 贴图的设备上切至 3×3。双击版可用 `?lite=1` 试 2×2。两入口都含本机研究资源，不能对外分发。

大地图界面见[可交互图集](dist/world-ui.html)和[UI 美术资源库说明](docs/worldmap/UI-LIBRARY.md)。这份早期参考版在左下放置旅人头像和快捷操作，中间为时间控制，右下为资源样例。右下除行速以外的数字仅供排版参考，未接入经济系统。

旅人从清洲城外步行出发。左键单击陆地或水面以 1 倍速出发或改道，双击以 4 倍速赶路。右键点名旗或建筑也可单击前往、双击快进。选中据点后点“前往”按 1 倍速出发。下令后镜头跟随旅人，抵达自动暂停。按 M 上下马，空格暂停或继续，行进中用底部双箭头切换 1、2、4 倍速。刷新后回到起点。

按住左键拖动地图，或用 WASD 平移镜头。平移后镜头停在查看位置，旅人继续赶路。点左下角角色头像或按 F 重新聚焦并跟随。按住右键拖动旋转镜头和调整俯仰，滚轮缩放，两者均保留当前跟随状态。按住 Shift 拖动仍可平移。搜索据点时可以正常输入字母。

寻路线和终点标记默认隐藏。点左下角三点，打开“寻路线（调试）”即可查看，也可用 `world.html?debug=1` 启动。左下折扇打开舆图，城楼返回天下。没有本机参考图时保留基础文字操作栏。

路线优先沿原画主路行进。主路与河道交会的浅色砂砾滩可步行或骑马通过。离开浅滩进入河道、湖泊或海面时自动换船，上岸恢复之前的步行或骑马状态。目的地在深水时停船等候下一次指令。南海图的四个海外港口仍只供查看。在“地势”中可开关“道路航线”和“路网高亮”。调整显示不会改变寻路。在更新原画或旧路网数据后，先重建地形，再运行 `python -I -B tools/world_roads.py` 生成通行数据与路面纹理，需 NumPy、SciPy 和带 ximgproc 的 OpenCV。运行 `node --test tests/travel.test.cjs` 检查本土通行。

右侧城楼按钮或 G 打开 274 处据点一览，支持名称、势力、国名和编号检索。点“天下”看 270 处本土据点，在“舆图”中切换南海图查看釜山、宁波、那霸、吕宋，或切换山海近景等视点。展开“地势”控制林木、海流、路网、名旗和建筑。按 T 正俯视，点“原寸”看原生像素，按 H 隐藏或显示界面。

地形为高度驱动的三维网格。近景用 Astra 的 `@astra/engine/water` 生成波面法线，河、湖、海按距岸距离着色。只有海面叠加 `waterPass` 的海流。关闭“海流”可将波相固定在起点。更新岸线后依次运行 `python -B tools/world_surface.py`、`python -B tools/world_currents.py` 和[据点选址脚本](docs/worldmap/SETTLEMENTS.md)，重新构建预览。运行 `python -I -B tests/world_surface.py` 比对高清地形，再用 `python -I -B tests/settlement_atlas.py` 检查选址，`python -I -B tests/world.py` 做离线浏览器自测。仅供本机开发，不进入 Town 候选和发布流程。详见[开发计划](docs/worldmap/PLAN.md)和[验收日志](docs/worldmap/ACCEPTANCE.md)。

## 选景和对照

- 点左上角标题或按 G 打开图录。用名称或 TOWN 原始编号 0–155 检索。左右方向键依次浏览，数字 1–6 切机位。地址片段 #town=33 一类链接可直达。
- 切换原色、晴蓝、暖霞、薄雾，保留当前镜头。C 键或“对照”回到参考机位，拖动分隔线查看左侧 DDS 缩览和右侧三维实拍。退出对照后拖动旋转、右键平移、滚轮缩放。
- 编号为场景序号加 39 × 色调序号。原始资源按重复构图分成 39 组，每组四张。名称和色调代称用于检索，不是地名或官方命名。几何按组共享。各组有独立的默认太阳方位和仰角，四版分别设置光强、日照角度和材质色调。640×360 的 WebP 在运行时仅供图录与对照。
- 场景 0 沿用原手工模型。其余场景按画面中地标、街道、人物与水岸的相对位置编排。单视图无法确定高度和纵深，背街、外城和岸线等是推断延展。造型、人数、光照和图像细节均有差异。它们是可以多角度观察的场景预览，未做地理测绘、寻路或逐像素复刻。

## 构建与验收

使用 Node 24、npm 和 Python 3.12。安装 python -m pip install -r requirements.txt 以及 npm ci --offline --ignore-scripts。游戏锁定 vendor 中的引擎包，构建需要相应本机输入，玩家运行不依赖引擎开发树或外部素材盘。升级时保留旧包及匹配的 npm 清单。

| 命令 | 作用 |
|---|---|
| npm run build | 生成 dist/index.html，不更新发布版 |
| npm run candidate | 从源文件生成城镇图录 candidate/index.html（不含 --owari），仅供验收 |
| npm test | 在候选上跑离线 Chrome 交互回归，另需 websocket-client 1.9.0 |
| npm run qc | 独立验收已有候选，写入 D:/AstraQC/Taikou3d/latest 的 report.html 与 report.json |
| npm run check | 复核源码与候选一致，再跑交互回归和独立验收 |
| npm run release | 重建候选、交互回归、全量独立验收，全部通过后原子替换 release/index.html |
| python -I -B tests/preview.py | 另行回归已有发布文件 |

交互回归覆盖 156 编号、39 组六个机位、对照、灯光和萤火。完整验收还需本机 Chrome、D:/Astra/tools/qc/requirements.txt 中依赖、独立入口 D:/AstraQC/Taikou3d/gate.py 及 E 盘原始 DDS。它们只在开发和验收时使用。

原机位按 1920 × 1080 逐景比对。000 的近似指标用于定位差距，发布要求每个像素 RGB 一致且通过三维探测。失败后查看报告中对应编号的误差图与最差区域，在源码修复并重建。旧报告、旧 release 或单项通过均不能作为交付授权。候选变动需重新全量验收。

## 内容与来源

- src/scene/town.py 和 hero.py 保留 0 号布局。forts.py 负责其余城郭，places.py 负责市场、港湾、村落和机位。structures.py 提供建筑、植被、船和行人，environs.py 负责外围补建。palisade.py 生成架空竹楼、屋顶、栈台与木梯。共用 architecture.py 的几何指令与原有编码器。
- src/web/view.html 负责渲染，atlas.js 和 atlas.css 负责图录与对照，fireflies.json 是萤火参数。萤火是发光精灵，没有额外点光源。
- assets/materials 存放现有材质，assets/town 保存本机提供的游戏图像缩览和 catalog.json。目录含原始文件哈希和缩览校验值，仅供本地项目使用。没有将游戏素材上传至引擎仓库。
- assets/town/material-grades.json 按编号 0–155 排列，每行按 tools/build.py 的 names 顺序，为每种材质记录 RGB 三个百分比增量。0 表示原色，正值增亮，负值压暗。每组参数在所有机位共享。校色依据开发渲染中各材质覆盖区域与对应参考缩览的统计差异，使用有界拟合，水面与植被另限色偏。校色不存储屏幕坐标、纹理或阴影。布局、光向或材质发生变化后需要复查色差。
- 默认日照参数存放在 src/web/atlas.js 的 daylights 和按个别版本优化的 seasonalSun。日照经 WebGL 深度图实时投射，手动拖动太阳面板可复核。修改天气时需复测四版与高空视角。
- 只有刷新缩览和源数据时需要执行 python -B tools/import_town.py "E:\taikou5\TaikouImage\TOWN"。导入仅只读访问原始文件。相同构图按边缘相关性校验，几何仍需独立编排。
