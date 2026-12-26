# Taikou3d · 织丰商街测试町交接

用户已要求停止本轮开发。等下一会话指示再继续。先看[当前可玩测试町](../../dist/sho-town-a.html)和下文限制。用户希望在游戏中用第三人称真实体验织丰建筑的体量、材质与街巷，重视跨城市复用、网页占用和道馆 UI。当前画面尚未得到用户验收。

## 三个入口不要混淆

| 入口 | 当前内容 |
|---|---|
| [织丰商街](../../dist/sho-town-a.html) | 本轮最新独立本机测试。实际使用用户上传的 sho_town_a.glb 中的建筑、摆位、贴图与道具，未挂到大地图。仅提取低地商街，整座场景未复刻完成。 |
| [清洲町布店](../../dist/kiyosu.html#cloth) | 206 的原创建模试作。30 栋，12 号布店与旅宿可入。用户不满意建筑玩具感。布店已改四开间，二层、深檐、柜台与格窗，仍为原创模型。见 [WALK](kiyosu-1560/town/WALK.md)。 |
| [大地图直达清洲町](../../dist/world.html#cloth) | V18，81 清洲城和 206 清洲町是两个相邻目的地。进入 206 用 iframe 打开上行页面。81 仍进原图录。大地图维持 Astra WebGL2，未替换成织丰商街。 |

此前资料见 [全场景与网页方案](../WEB-ART-PLAN.md)、[清洲规划](kiyosu-1560/README.md)、[大地图验收](../worldmap/ACCEPTANCE.md)。用户对 UI 要求沿用道馆，已从 docs/ui/night-raid/review.css、labs/elements/raid.css 提取键帽、提示和操作页样式。地点放左下，右下为近距离提示。大地图在 206 就绪后收起重复返回。

## 运行与重建

用户明确自述织丰作者并授权复刻，已将下列 GLB 作为附件提供。保留原文件只读，无需重新解包。当前 SHA256 为 766a8ffc27459da44f685fb859fdd0738a016ca25eab76e5ac387c4db4fcdea7。构建脚本只接受这个已查过的导出。仅本机开发，沿用本机角色数据，不提交素材、不发布。

```powershell
Set-Location D:\AstraProjects\Taikou3d
npm run build -- --sho-town 'D:\BrainMaker\图片重建地编和模型\织丰重构\web\glb\sho_town_a.glb'
```

直接双击 dist/sho-town-a.html 即可离线运行。WASD、Shift、鼠标拖动、滚轮、Tab 或 T、H、F1。数字 1 鱼铺、2 米铺、3 开放町屋、4 长街。也可用 #fish、#rice、#open、#street。R 回初始点。Esc 加载 world.html#kiyosu，须有同目录大地图。E 仅显示简短说明，无交易。

- 构建入口 tools/build.py，专用 tools/sho_town_preview.py。共享打包在 tools/kiyosu_preview.py。Three r188、GLTFLoader、DRACOLoader 和 WASM 均来自 labs/elements 现有锁包。无外部联网依赖。
- src/web/kiyosu/sho-town.js 负责原型装配、镜像、可见性、地坪、碰撞和四个跳点。street.js、street.html、play.js 共享渲染、HUD、角色与输入。清洲町专用的地点和碰撞已从 play.js 拆出至 locations.js。主工程锁 Astra 0.15.0，复用 controls 和 animation。三个独立 labs 仍 0.11.1。本次未改引擎或锁包。
- 研究依据为 H:\SteamLibrary\steamapps\common\Mount & Blade II Bannerlord\Modules\LivingWorldNpcs\Debug\offline\织丰美术素材学习说明.md。原库只读。对应摆位表在织丰重构\scenes\sho_town_a.placements.json。GLB 为重构工程导出，存在悬空、重复节点和未配材质的部件。

## 当前边界与实测

源文件 56,017,080 B，7,730 节点、203 网格、54 张内嵌 512 方图。A/D/E/F 町屋节点分别 2/11/50/16，包含重复和异常高程。D 型 4 鱼铺、4 米铺、3 开放铺。按节点全部展开约 3,112 万三角面。

构建器筛选 665 < X < 1000、343 < −Z < 567、108 ≤ Y < 123，并去除相同网格和变换的重复项。实际装配 3,303 个放置、143 种网格、40 张图、70 栋町屋。保留原 Draco 流，按原型解码，按镜像符号分开实例化。裁剪后 GLB 38,475,848 B，最终单页 55,270,414 B。整片一次性解码，距离剔除仅减少绘制。尚未达到正式网页预算。

最新实拍目录为 [本机实拍目录](../.local/links.md#ref-4d21fd79595e)。fsho1.png 至 fsho4.png 对应四个数字键。sho1.png 至 sho4.png 是翻转贴图 V 轴前的早稿，旧米铺点会卡住。最新稿调整过米铺与街道跳点、太阳方向、贴图 V 轴。鱼铺格扇已能正确显示，其他材质方向仍待比对。

Chrome 无头离线 1200 × 750，一次导航至 ready 约 2.06 秒。四点均按 W 约 0.8 秒，各向前移动约 2.04 米。四点初始绘制统计分别为 85 / 249 / 197 / 104 次，约 163 / 265 / 185 / 271 万三角形。Chrome 进程树 RSS 加总约 1,290 MiB，可能重复计共享内存。JS 堆使用约 54.5 MiB，后备存储约 240.9 MiB。未测实际显存和持续帧率。

## 下次优先处理

1. 先在游戏看四个机位。商街地面目前由町屋高度插值得到，地表用项目泥土材质。原桥和挡墙仍在，但没有还原水渠，地面穿过桥下。远景留白。可先核对原四座木桥的 X、−Z 坐标 (722.7,439.0)、(761.2,446.5)、(851.6,464.2)、(898.2,473.9)，再处理两岸、过桥和水面。
2. 当前全部町屋用整块矩形碰撞。3 号开放町屋虽能看进屋，仍走不进去。先验证门洞、室内地面与镜头，再宣称可进店。检查组件缺材质的问题，部分米俵、摊架、木桶目前用项目木材着色。保留已上传模型，不要用程序盒子替换。
3. 优先减少高三角面道具、重复子网格绘制和整包常驻成本，验证共享资源、分区加载与释放。先测试再考虑是否移植到清洲町。不要直接覆盖 206。
4. 共享行走逻辑拆分后只验证了测试町。此前清洲町从大地图进出布店、两种构建及 26 项 Node 测试通过均早于拆分。后续需重跑 npm run build -- --world、npm run build -- --world-split、node --test tests/*.test.cjs、python -I -B -u tests/world.py，并复测 #cloth、Esc 和遮挡。未跑本稿候选与正式发布 QC。

先读仓库及上级 AGENTS.md、README 和 docs/PROGRESS.md。开工与交接运行 node D:\Astra\tools\astra.js status D:\AstraProjects\Taikou3d。工作树有大量未提交和未跟踪文件，不要清理或回滚。不要编辑 dist、安装包、裁判或 release。
