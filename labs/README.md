# 太阁世界 · 战场试验

打开[战场试验入口](index.html)进入本机开发版。点击封面或下方的引火入口运行实时场景。三个项目保留自己的构建脚本、锁包、候选和测试。与主工程共用[动画底层](../docs/ARCHITECTURE.md#四个工程入口的动画归属)，独立安装的归档必须与主工程逐字节一致。主游戏的 Town、大地图、品控与发布流程不依赖 labs。这里的 HTML 内含本地研究素材，不随正式游戏分发。

| 目录 | 目标 | 固定的 Astra | 入口 |
|---|---|---|---|
| [front](front/README.md) | 玩家近战、千人野战、攻城、庭院、双画风与手柄 | 0.37.0 | [运行](front/candidate/index.html) · [回归](front/TESTS.md) |
| [emberfall](emberfall/README.md) | 攻城器械、双骨 IK、投射物、雨雪、地表和光影 | 0.37.0 | [运行](emberfall/candidate/index.html) · [行军](emberfall/weather/steps.html) · [回归](emberfall/TESTS.md) |

## 元素试验

[角色装配与装备](../docs/ARCHITECTURE.md#角色装配与装备)共用主工程的角色目录、骨骼挂点和批次组合。每个试验场都从各自的锁包取 Astra 接口。切换兵器或装束时复核道馆的实绘批次，变更远近景时复验阵前与烬关的持械与空手状态。

[引火](elements/candidate/index.html) 单独锁定 Astra 0.37.0。恢复本机忍者和《阵前》战斗素材后，可[进入《剑术道馆》一对一切磋](elements/candidate/kenjutsu.html)。Enter 开战，Tab 在肩后和俯视间切换。本机恢复忍者素材后可进入[忍术演武](elements/candidate/index.html#ninja)按 1 到 4 试招。点击「特效工坊」试放火球、冰锥和忍术，或用「演示携火」检查地表反应。构建、回归和本机输入见[操作说明](elements/README.md)。下方的恢复和构建命令针对原有两个场景。

## 统一渲染版本

《阵前》《烬关》《引火》各自锁定 Three.js 0.188.0。构建时 [three.mjs](three.mjs) 从当前试验目录校验并嵌入核心模块、WebGL 渲染器和许可。三个场景可直接离线打开。天气和行军图册仍指向《烬关》同一候选页。静态图册保留原有截图。

在没有缓存的新机器上，先联网运行一次 `npm cache add three@0.188.0 --ignore-scripts`，或从可信环境预置 npm 缓存。《引火》还需分别执行 `npm cache add three.quarks@0.18.0 --ignore-scripts` 和 `npm cache add quarks.core@0.18.0 --ignore-scripts`。之后可离线安装。后续升级请一起检查三个锁文件、共享打包器、角色阴影、体积光和浏览器版本断言。Three.js 与 Astra 的版本独立管理。特效工具选型见[渲染验证记录](elements/VFX.md)。

## 本机重建

下列命令从 Taikou3d 根目录执行。需要 Python 3.12、Node.js 22.14+ 和 npm。首次恢复或切换锁包后才需要重新安装。请勿在主项目目录直接执行以下子项目的安装命令而省略 --prefix。

~~~powershell
python -B labs/restore.py
npm --prefix labs/front ci --offline --ignore-scripts
npm --prefix labs/emberfall ci --offline --ignore-scripts
npm --prefix labs/front run build
npm --prefix labs/emberfall run build
npm --prefix labs/front run check
npm --prefix labs/emberfall run check
~~~

两项 build 各自生成本目录的 candidate/index.html。check 在临时目录重建并逐字节比较。《阵前》还会运行战斗、回放和模拟手柄测试。两项均不启动浏览器。两边都检查实际模块来源和锁定版本，缺包时不可借用主游戏的引擎。测试在各自目录内运行。阵前用 node test.mjs、node pad.test.mjs 和 python -B verify_vista.py，烬关用 python -B verify_steps.py、python -B verify_weather.py 和 python -B verify.py。浏览器测试使用静音 Chrome 临时配置及 Python websocket-client。主项目的 npm run check 和独立 QC 另行运行。

## 新检出与素材恢复

Git 保存场景代码、手写模板、动作窗口配置、测试、构建脚本、锁文件和各版本的引擎包。合并角色数据、贴图、迁入时的 Three.js r160 备份、音频、生成的页面、图册截图和开发记录保存在本机。inputs.json 记录迁入时两套演示的 105 个原始文件的相对路径和 SHA-256，以及迁入时的候选哈希。恢复脚本仍核对原始归档中的 r160，构建和运行已切换到 npm 锁定的 r188。校验值只验证一致性，不授予分发许可。

在新工作树执行下列命令，$source 指向同时含 Front 与 Emberfall 的原始目录，或另一份具备完整素材的 labs 目录。然后执行上面的安装和构建。省略 --previews 时只恢复运行必需的输入。--lab front 或 --lab emberfall 可以只处理一套。

~~~powershell
python -B labs/restore.py --from "$source" --previews
~~~

恢复脚本先校验全部必需输入，遇到缺失或冲突时不覆盖已有文件。截图只用于本机图册，缺少时不影响实时场景。试听库、外部源盘、旧版存档、原始测试日志和素材加工中间文件由原工作目录单独保留。素材有意改版时先保存来源、复核使用范围和差异，再维护清单并重新验证。不要用改写清单来消除异常。

## 后续开发

- 三个场景现在从 labs 维护。原始目录只作备份与素材恢复来源。现有场景内保持扁平源码，避免改写已验证的打包顺序。新建目录或新增文件类型时先检查 labs/.gitignore，再审查 git status，防止漏交源码或提交素材。
- 下一步在 Astra 设计通用粒子系统，参考引擎 docs/fx-next.md。先用无素材场景做模拟和预算回归，再选用 emberfall 的 fires.js、footsteps.js、weather.js 联调。游戏负责投射、碰撞、地表和伤害，特效负责表现。
- 引擎新版本先单独验证，再升级一个试验场景的 vendor、package.json 与 lock。保留可回退版本。跨场景共用的玩法逐项进入正式项目，切勿将实验版入口整体加入发布包。
