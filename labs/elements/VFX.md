# 《引火》特效资产和渲染模块

这份记录区分已验证的渲染能力和拟议的通用框架。三个试验场使用 Three.js 0.188.0，保留各自的 Astra 版本。《引火》使用 Astra 0.10.0 的 createEffectPlayer 调度，在游戏侧接入 three.quarks 和 quarks.core 0.18.0。引擎不依赖 Three.js 或 Quarks。

## 实战复用

[combat-effects.js](combat-effects.js) 在构建时从已有轨道生成六项独立变体。凤仙火投送五枚火弹，水龙弹沿动态样条绘制龙身，土流壁和替身术的地物由关卡维护，风遁和黑炎影响场景与状态。基础四招可在工坊编辑，六项变体尚未加入工坊下拉框。战斗刀光从骨骼挂点取样。所有伤害判定独立于表现池和声音。

## 增加或调整轨道

[spell-bank.json](spell-bank.json) 顶层以技能或环境效果名索引。steam 和 cinders 分别绑定蒸汽和燃尽地格，独立于工坊的技能开关。每个值是工坊能导入导出的单技能对象。把导出的内容写回对应键，执行 npm run build 和 npm run check。构建时加载实际适配器预编译，并将数据、模块和许可嵌入候选文件。请勿手改候选页。

- version 为 1。每技能最多 16 轨，name 不重复，phase 可用 charge、flight、hit。挂点依次为手部骨骼、弹道位置、结算落点。offset 使用引擎坐标，第三轴朝上。at 和 duration 以模拟秒计。enabled 默认为真。
- [spells.js](spells.js) 将 flame、halo、spark、mist 分配给原生粒子材质，使用独立的样式编号。trail 记录旋转跟随点，按历史位置收细和淡出。mesh 按种子生成受重力影响的碎片。两者共用 Quarks 批处理器，低档最多 8 组，高档 32 组，超额请求被丢弃。light 在已有动态点光源中使用首个活动挂点，crystal 按飞行方向放置棱晶。命中阶段持续发射和灯光须写 duration。
- [play.js](play.js) 每步从世界读取在途技能，更新挂点和渲染器，再推进阶段时钟。命中由世界事件独立驱动。中断停止发射并取消等待中的轨道，重置立即清理。切换后端不改写施法。地表、角色状态和持续燃烧仍由各自模块负责。
- [workshop.js](workshop.js) 编辑当前页草稿。导出的是 Astra 资产，不兼容直接导入 Quarks 编辑器工程。支持轨道参数、JSON、序列帧生命周期曲线、混合选择、按技能撤销与重做。曲线由 Astra curves 模块在归一化寿命上求值。未实现节点图和工程持久化。
- arc 与 vortex 分别绘制分叉电弧和旋转流线，参数为 count（1 至 16）、radius（0.05 至 2 米）、color（三通道 0 至 6）。最多八组，共用场景的几何实例池。命中阶段必须有 duration。武器挂点与命中事件由游戏提供，调整轨道不会更改伤害、突进、分身或地表结算。

## 序列帧制作和导入

[atlases](atlases/) 中的 flare 和 smoke 来自本项目的 [bake-plume.py](bake-plume.py)。脚本在 144³ 网格上模拟喷流、速度投影、热浮力、平流和冷却，沿倾斜视线累计透射率。分别输出 36 帧火焰和 36 帧烟气。图集随试验场保存。常规离线构建和游戏运行均无需 CUDA 或 Python 烘焙依赖。

重烘焙使用 Python 3.12、PyTorch 2.6.0+cu124、NumPy 和 Pillow。以下示例在新的临时目录生成备选图集。不同设备上的数值和压缩字节可能有差异。保留已有资源，确认预览后按新 ID 引入。

~~~powershell
$job = Join-Path ([IO.Path]::GetTempPath()) ('astra-bake-'+[guid]::NewGuid())
python -B bake-plume.py $job
python -B D:\Astra\tools\flipbook.py "$job/flare" "$job/packed" flare --fps 55 --author "Astra lab" --source bake-plume.py --license "Original project simulation"
python -B D:\Astra\tools\flipbook.py "$job/smoke" "$job/packed" smoke --fps 24 --author "Astra lab" --source bake-plume.py --license "Original project simulation"
~~~

其他制作软件可导出从 0000.png 开始、连续编号、同尺寸的静态 RGBA PNG。采用直通透明度和 sRGB，填入真实来源、作者和许可。将打包输出的一对 PNG 和 JSON 放在 atlases，重建后工坊的资源列表自动更新。运行 npm run build、npm run check 和 python -B verify.py --shots。构建校验 PNG 头、尺寸、SHA-256、清单和引用。相同图像只允许一个 ID，重复引用请使用同一 ID。元数据记录来源，构建不验证对外分发权。

flipbook 轨道以 asset 引用资源。size 为起止高度，单位为米，宽度按原比例。playback 控制速度，life 为时长上限，rise 控制总上升距离，turn 为总转角，color 为线性 RGB 增益，opacity 控制透明度。帧时间由模拟步推进，暂停时保持。每张图集一个实例批次，软深度交界并使用预乘透明度插值。全部图集合计高档最多 32 个实例，低档 8 个。相邻燃尽地格共用轻烟，最多 8 或 2 处。图集为朝向相机的投影片，按俯角在低、中、高三套同步烘焙之间插值，单套输入保持固定视角，不参与镜面反射和逐像素体积阴影。多个透明批次之间未做逐实例深度排序。

## 选型依据

- [Niagara 的系统、发射器和模块栈](https://dev.epicgames.com/documentation/unreal-engine/overview-of-niagara-effects-for-unreal-engine?lang=en-US)适合组织一项技能的多个表现阶段。先用有顺序的模块列表表达产生、更新、事件和绘制。节点编辑器可以在资产格式稳定后读写相同的定义。
- [three.quarks](https://github.com/Alchemist0823/three.quarks) 0.18.0 和 quarks.core 0.18.0 用于当前的拖尾和碎片。两包锁定相同版本并保留 MIT 声明。现有[编辑器的依赖表](https://github.com/Alchemist0823/three.quarks-editor/blob/master/package.json)仍使用较早的库，导出的 JSON 要验证兼容性。
- [Effekseer](https://github.com/effekseer/Effekseer) 可用于离线制作，[录制工具](https://effekseer.github.io/Helps/16x/Tool/en/ToolReference/record.html)可输出图集。优先验证烟尘、冲击闪光、火星等单层素材。需要真三维特效时再评估 [EffekseerForWeb](https://github.com/effekseer/EffekseerForWeb) 的 WASM、离线资源定位、深度共享与透明排序。素材授权独立核对。

## 接入前的本机隔离检查

在独立系统临时目录使用三个演示共用的 three.mjs 打包，额外通过 import map 嵌入 three.quarks 和 quarks.core 的 ESM。离线 Chrome，WebGL 2，384 × 256，独立场景各放一个移动发射器，使用基本材质，以每秒 80 个、寿命 1.4 秒推进 65 次 1/60 秒，检查实际绘制、像素回读与 WebGL 错误。

| 模式 | 粒子 | 绘制调用 | 三角形 | 有可见像素 | GL 错误 |
|---|---:|---:|---:|---|---:|
| BillBoard | 87 | 1 | 174 | 是 | 0 |
| Mesh，立方体 | 87 | 1 | 1044 | 是 | 0 |
| Trail | 87 | 1 | 1738 | 是 | 0 |

该检查只验证最小渲染路径。多发射器合批、技能材质、软粒子、骨骼跟随、跨场景释放与实际帧时间仍需单独验证。

## 下一步

1. 把序列帧的来源管理和打包校验扩展到网格和材质，评估水平角变化、光照变化和透明排序。尚未接入 Effekseer。
2. 增加层级控制，继续改善火焰、烟尘与冲击形态。评估将雷击、毒雾等旧技能移入资产。
3. 使用固定机位比较 1、32、128 并发，测量 CPU、GPU、P95、绘制和内存。在另外两个关卡验证复用。当前只做功能和浏览器回归，未获得独立美术验收。
