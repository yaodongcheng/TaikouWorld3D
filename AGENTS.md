## 太阁世界顶层设计 · 每次开工先读

1. 先读 [README.md](README.md)、[顶层设计与文档规则](docs/design/README.md)、[世界仿真技术约定](docs/design/SIMULATION.md)、[当前进度](docs/PROGRESS.md)。这些入口在仓库内，不能依赖聊天记录或本机记忆。用户最新明确要求优先。
2. 开展玩法、历史、AI、沙盘、关卡、战斗与调试工作前，再读 [同局接管](docs/design/LIVING-HISTORY.md)、[历史引导与开发顺序](docs/design/HISTORY-PLAN.md)、[事件数据](docs/design/BATTLE-RULES.md)、[实玩推演](docs/design/TWO-BATTLES.md)及[史料与现状](docs/design/BATTLE-EVIDENCE.md)。旧总案和原型只供追溯。清洲急递、买布已废弃，禁止继续扩展。
3. 区分用户已定规则、待验证提案和代码实况。新增或改变顶层规则时，同步更新设计索引、受影响的技术正文和进度，核对相对链接。不得把提案或纸面推演写成已实现功能。
4. 主游戏维护一个发行包，内置仿真调试界面，正常游玩默认隐藏。开发者可在同一世界切换全知与人物所知。全局历史规划与人物规划按双层 GOAP 思路设计，历史引导只促成机会，不改写玩家决定与真实结果。

## 构建与发行

Only a successful gated release/ goes to players. The legacy release predates QC.
Edit src/scene, src/web, assets or tools as appropriate. Keep game-specific code here.
Check the pinned node_modules/@astra/engine README and exports before adding a subsystem.
Do not edit installed modules, packed versions or generated HTML. Use OS temp for probes.
Use npm run build for previews, npm run candidate and npm run check for validation, npm run release for gated promotion. Inspect the independent report and fix each failing scene. Never write release/ directly, edit the referee or lower thresholds. The built-in simulation inspector ships hidden in the same game package. Keep standalone probes, test harnesses, dumps and local logs outside release/.

## Git 与本机资料

- 先核对实际分支、工作树与 [Git 维护说明](docs/GIT-MAINTENANCE.md)。当前基线只提交经审查的源码、手写配置、资源指纹和锁定的代码包。更新依赖时同步核对各入口的白名单。禁止强行添加被忽略的素材和本地备份。可用 `npm run test:core` 做无美术输入回归，正式验收仍按上文执行。
- 保留工作目录里的本机输入。不要用清理被忽略文件的命令重置工作区。机器专用参考链接放在 `docs/.local/`。

## 太阁世界美术与交互

- 后续设计或修改界面、场景、剧情镜头和战斗显示时，先读[项目美术设计语言](docs/design/VISUAL-LANGUAGE.md)和[顶层设计第六章](docs/design/README.md#界面美术设计原则)，对照清洲篇已选画面。旧版未通过提案和织丰原色试稿只供追溯。
- 贯彻「从古书走进战国」。查阅与比较用和纸、靛色书衣和绘札，空间、人物关系与动作交给三维场面。优先复用[无字图集](assets/career/README.md)、通用对白与道馆常驻 HUD。保持信息完整，精简重复文字和常规按键说明。用实际项目场景或中性背景评审。

## 可玩场景与动作

- 新做第三人称或俯视场景，先看 [道馆建模经验](docs/ui/SCENES.md)。记录了地标分区、可走范围、地表网格、相机、光照和四角回归方法。对应实现位于 labs/elements/hall.js。
- [剑术道馆与兵器研习](labs/elements/README.md) 在 labs/elements 独立构建。兵器与角色动作来自用户提供的本地 Motion Lab 导出，转换结果与候选包留在 Git 和 release 之外。普通切磋和原动作研习有独立入口。

## 动作与音效的本机参考库

- Taikou3d 新选动画、武器、碰撞、受击、移动和系统音时，优先检索用户提供的 `D:\BrainMaker\仁王资产解包分析`。先读该项目 docs 下的 13、12、10、11、07，再查 [本机检索与道馆适配记录](labs/elements/SOUND.md)。
- 每次记录选择理由、原始包号与资源编号、文件路径、适配方式和实际验证结果。检查骨架、重定向、根位移和实播。音效帧只用于对声，分支先分清变体和混音层。原库只读，按需选段，第三方素材限本机研究及原型，禁止入公共仓库或对外发布。

## 战斗音频交接

- 先查对应场景的构建脚本。空间混音复用 Astra 的 `@astra/engine/audio`。保留各场景现有选源，程序合成音色优化暂缓。
- [阵前](labs/front/README.md) 的 `labs/front/forge.py` 生成原创音效，`build.py` 打包 `original/*.wav`（22 类、66 条）。`research/` 仅供本机参考试听。
- [烬关](labs/emberfall/README.md#本机音包版) 在本机优先沿用《只狼》选段。`labs/emberfall/build.py` 只按 `local-audio/manifest.json` 校验和打包 15 类、32 条采样。近战选短格挡、刀甲碰撞，避免长尾敲击声。缺失时查 [素材恢复](labs/README.md)，不要静默回退到 `original/`。
- [元素实战](labs/elements/README.md) 的道馆用 `prepare-sound.py` 从上述总库选出本机小音包，沿用旧弹反、倒地等声音。十人战场在存在 `ninja.local.json` 时仍从《阵前》读取 blade、armor、evade、fall、charge、break 六条 0 号合成音。修改前核对实际入口。
- 本机音频、试听、混音和内嵌成品留在 Git 之外。《只狼》选段仅限本机研究与演示，对外发布前替换为原创或已获授权的音源并复核构建内容。


## 引擎同步

- 跨项目资源统一从 [D:\Astra\ResourceLibrary](file:///D:/Astra/ResourceLibrary/README.md) 进入。按需查阅[动作交接](docs/design/ASTRA-ANIMATION-HANDOFF.md)和[城镇交接](docs/design/ASTRA-TOWN-HANDOFF.md)。游戏构建锁定内容版本，运行时不依赖开发目录。

新增能力、修复通用缺陷或升级前，先读 [Astra 游戏工程约定](../AGENTS.md#新功能与-astra-同步)。开工与交接运行 `node D:\Astra\tools\astra.js status D:\AstraProjects\Taikou3d`，逐个核对主工程和独立 labs 入口。待提炼或待接入事项记在 [项目进度](docs/PROGRESS.md)，用 `- [ ] [Astra]` 标记。
