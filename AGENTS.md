## 太阁世界顶层设计 · 每次开工先读

**玩家开局只沿用首册。** 先看[从开卷到接手人物](docs/design/PLAYER-EXPERIENCE.md#从开卷到接手人物)和[首册原图与试演](docs/design/atlas/UI-01.md)。无档从 A01 桌上书封进入「剧本选择」，有档从 A02 继续或转 A03 新开。新局按 B 选章读介绍、C 选人看详情，开始后直接交还角色。尾张一日地图上的启动控制台（`owari-launch`）已废弃。禁止把「亲自出阵 · 织田信长」、事件簿选事选人、临阵接管或对应直达参数当成玩家开局、试演、录像或评阅入口。即便本机包还能运行，缺段也要停下标明。只废弃启动捷径，局内接战、历史仿真、战场和角色保留。

### 方案弃用流程

1. **核对范围。** 用户明确弃用后，用 `npm run project -- find 旧名称`、`plan` 和 `impact` 查旧名、按钮、直达参数、源码、调用方和评阅材料。区分废弃方案、暂停事项与仍需保留的共用能力。部分弃用时单列能力，避免把整套系统一并作废。
2. **登记并给出去向。** 在[能力登记](docs/registry.json)沿用原 ID 或给独立旧入口建 ID，纳入相应整合路径的「对照」并注明只供追溯，标为「设计＝废弃、接入＝历史、发行＝未发」。如实记录源码、实机、玩家状态、依据、原调用、保留范围和替代路径。同步[已废弃方案](docs/design/README.md#已废弃方案)、[定稿索引](docs/design/BASELINE.md)、原方案页和[当前进度](docs/PROGRESS.md)。本机图片、录像不写进登记。
3. **退出当前入口。** 移除现行文档、范例、试演、录像及批阅生成源里对旧方案的推荐和回退，复查生成结果和旧链接。历史证据与测试保留并标明用途。标记弃用不授权删除源文件、重建成品或改动未获准的玩法。未迁移的运行入口明确交接。
4. **防止误恢复。** 有源码的废弃能力同步加入 `tools/project.mjs` 的 `retired`，在 `tests/project.test.mjs` 核对删登记及误改阶段均被拒绝。交接前按原名和替代名反查，核对玩家第一屏、确认和返回，执行 `npm run review:reuse`、`npm run test:core`、`npm run project`。未经用户明确恢复，不得因旧成品可运行、历史测试通过或新方案缺段而重新启用。

### 第四阶段正式开发 01

已获准开发游戏和必要的 Astra 能力，暂不发布。先接通首册到清洲首次自由行动，核到请教、自宅和休息。

1. **继承已批 UI。** 动工前核专项、图号、版本、原图和试演。把布局、材质、字体、焦点、动效、返回做成共用控件。例文不提供剧情。缺口先说明场景、限制和拟新增内容，待用户决定。
2. **玩家体验组织连续经历。** 依据角色、关系、事件和行动调度现场、镜头、交互和控制权。UI 只呈现和传回意图，世界负责事实与关系。
3. **界面、人物、镜头和控制同验。** 在真实现场核对来意、距离、朝向、视线、遮挡、动作、声音、走时和接管时机。禁止静图代替实机。
4. **保留一个持续世界。** 历史机会与人物自主行动并行。存读、换人和进出现场继承时间、位置、任务、情报、关系与战争后果。交还的角色恢复自主行动，全知调试默认隐藏。
5. **当前人物体验优先。** 逐段交代我是谁、在哪里、为何在此、刚经历什么、能见闻什么、有何责任与动机、能做什么、谁在决定、行动后果与下一步缘由。严防跨视角泄密。即使后台正确，经历中断也要退回。

### 当前设计工作

**当前目标是把《太阁立志传Ⅴ DX》桶狭间与本能寺两个原版事件的不同人物经历转化为《太阁世界》的 3D 体验。** 先查[两场事件的接续顺序](docs/design/PLAYER-EXPERIENCE.md#两场事件的接续顺序)和[八条实玩](docs/design/PLAYER-EXPERIENCE.md#八条实玩留下的设计依据)，核对原作截图、输入和脚本条件，再从[定稿索引](docs/design/BASELINE.md)查已批 UI。每段写明事件、视角、证据、控制权、可知信息和后果，区分原作实玩、脚本分支、史料、本作提案。界面里的示例文案、旧原型和演示数值不能作为剧情来源或下一步任务。沿用已批界面，按专项与图号看原图，经历编号分开标注。缺原图时注明未核。

**体验图谱是持续设计任务。** 接续此任务时先读[品质目标](docs/design/README.md#体验图谱的品质目标)和[每轮设计与反证](docs/design/CORE-IMPLEMENTATION-PLAN.md#每轮设计与反证)。交付能看的图、具体反例、修改前后和下一轮起点。作者自查不能替代独立评阅或实玩。图谱与实机分开验收，开发按第四阶段授权执行。

**任意时代、任意主君、任意人物都能代入。** 每段先画通用处境和各方视角，再用具体人物演一遍。开工前换主君、换效忠关系、换时代和实际扮演者复查。人名、年份、事件名和专属剧本不能成为通用行动的开关。藤吉郎只是一份样例。

**按一段完整经历设计与验收。** 先读[最高开发纲领](docs/design/README.md#最高开发纲领)、[分段体验图](docs/design/PLAYER-EXPERIENCE.md)和[开发与验收顺序](docs/design/CORE-IMPLEMENTATION-PLAN.md#从体验图到实玩)。新增或重做玩家经历时，开发者先逐段交代所见、所闻、动机、选择与操作、等待与接管、当场反馈、持续后果和下一步。按[八条路线](docs/design/EVENTS-01.md)和[原图对照](docs/design/atlas/EVENTS-01-UI.md)逐步走查。先复用已批 UI，仅为无法判断的关键交接补必要预览。确需新界面时先交代原图限制并请用户决定。无需逐步重画八线预截图。开发时用真实场景、人物与连续操作录像逐段复核，禁止以拼接静图或原作录像代替本作实玩。交接分别写明图稿、走查、实机和玩家验收状态。

**当前任务状态看[项目进度](docs/PROGRESS.md)顶部。** 先核对用户最新指令和工作范围。管理审计只检查、记录和复现，不在核查中自行恢复已暂停的功能开发。涉及项目管理强化时先读[任务书与功能快照](docs/MANAGEMENT-HANDOFF.md)。交接前更新进度顶部的当前目标、暂停范围、未关闭项入口和下一步，长期定稿写回仓库。

**先检索再动工。** 在根目录运行 `npm run project`。每次设计修改、开发和重构先用 `npm run project -- find 玩家用语` 和 `npm run project -- plan 关键词` 查[能力登记](docs/registry.json)、原型、交互和资源锁。无匹配仍须搜索源码、构建、旧稿及 Astra。开发者主动给出原入口、目标、沿用部分、要抽出的规则和真正缺口。不要等用户点名旧原型。

**改一处要追到所有使用者。** 按[整合顺序](docs/ARCHITECTURE.md#技术原型与交互整合顺序)，改前用 `npm run project -- impact 相对文件路径`，交接用 `npm run project -- impact` 对照工作树。区分既有改动。原入口先留行为用例，再改唯一实现并逐个验证调用方。新增文件、模式、交互、构建分支或资源组同次更新现有登记与测试。动态入口也要核对确认、取消和恢复。禁止为通过检查删除参照或绕过未接项。按目标分别保留证据，缺口留在专项清单。不要把本机素材、生成包或私人路径写入登记。

**统一须验证迁移。** 用 `npm run project -- reuse` 反查跨入口技术与同名接口，用 `find` 查 Astra 待办。按[迁移批次](docs/ARCHITECTURE.md#如何从两套实现迁到一套)核对原行为、共同调用、旧分支退出和目标成品。涉及手柄先运行 `node tools/audit-input.mjs`，正式入口用 Astra `createGamepadReader`。改 AI、动画或判定先运行 `npm run project -- layers`，检查普通兵、精英和个人战。分开核对选敌频率、动画事件、命中、显示和伤亡回写，验证换档不能重置动作或重算伤害。单入口通过不能替另一处签收。

**复用是交付条件。** 改前运行 `npm run review:reuse -- 路径或关键词`，查[复用核对](docs/ARCHITECTURE.md#复用核对)。沿用已有公共实现，策略不同在公共库分策略。改后跑 `npm run review:reuse`、`npm run test:core` 和涉及的实包回归。增加公共入口同步登记 `公共调用`、唯一归属和行为测试。核对结果写入现有交接，已有 PR 时按工具给出的格式记录。不得通过改名、空调用、降低检查或删登记绕过。

**定稿优先。** 每次开工先读[定稿与验收索引](docs/design/BASELINE.md)，定位本次涉及的已定规则、共用实现和验证路径，再读下列正文。新场景、原型和重构同样适用。先查实装再改，禁止用临时简版替代已有方案。发现偏差在任务范围内直接纠正。仅新增或改变重大玩法时与用户讨论，已有决定勿反复询问。新定稿要同步索引、正文、进度和可执行回归。

**按目标入口验收。** 接入现有系统时，先从原入口枚举玩家行为、NPC 主动决策、资源、状态、动作与碰撞、响应、音画、操作和回写。逐项登记目标入口证据、差异和未验项。组件同源、注入接触的测试或源场景通过均不能证明目标场景已接通。不得要求用户逐项找漏。个人战斗额外运行 `node tools/audit-combat.mjs`，未关闭项照实交接，不能以 `npm run test:combat` 通过替代完整接入审计。

**场景调用共用玩法。** 先查[工程模块归属与现有例外](docs/ARCHITECTURE.md)。 新增或重做功能先查现有入口，从输入追到状态、表现、结算与回写。发现能力困在某个场景时先分离规则，原入口和新入口一起迁移。禁止主游戏从实验场导入玩法源码，禁止把同款 HUD 或同一张参数表当成共用行为的证据。构建可以按现有白名单取用素材和表现组件。

涉及个人战斗先读[战斗模块与责任边界](src/combat/README.md)和[道馆到尾张的逐项审计](docs/COMBAT-AUDIT.md)。通用近战规则归 src/combat，场景负责名册、场地、目标、输入、表现和世界回写。改动共用行为运行 npm run test:combat（含道馆浏览器检查），新增入口同时补[依赖与行为回归](tests/combat.test.mjs)。新能力按上级约定先查 Astra。

交接运行 `npm run test:core`（含登记、依赖和反例），再跑 `npm run project` 检查下一会话能否接手。军令接入在有匹配成品的工作站补 `npm run audit:orders`。只读核查保留失败包，禁止为了核查重建覆盖。改动个人现场必须执行索引中的无资源回归和本机实玩检查，尾张运行 `npm run test:owari:play`，按玩家画面和输入结果交接。只通过日志、构建或脚本检查不能宣称已可玩。缺素材、设备或未验项如实写明。

1. 先读 [README.md](README.md)、[顶层设计与文档规则](docs/design/README.md)、[世界仿真技术约定](docs/design/SIMULATION.md)、[当前进度](docs/PROGRESS.md)。这些入口在仓库内，不能依赖聊天记录或本机记忆。用户最新明确要求优先。
2. 开展玩法、历史、AI、沙盘、关卡、战斗与调试工作前，再读 [同局接管](docs/design/LIVING-HISTORY.md)、[历史引导与开发顺序](docs/design/HISTORY-PLAN.md)、[事件数据](docs/design/BATTLE-RULES.md)、[实玩推演](docs/design/TWO-BATTLES.md)及[史料与现状](docs/design/BATTLE-EVIDENCE.md)。旧总案和原型只供追溯。清洲急递、买布已废弃，禁止继续扩展。
3. 区分用户已定规则、待验证提案和代码实况。新增或改变顶层规则时，同步更新设计索引、受影响的技术正文和进度，核对相对链接。不得把提案或纸面推演写成已实现功能。
4. 主游戏维护一个发行包，内置仿真调试界面，正常游玩默认隐藏。开发者可在同一世界切换全知与人物所知。全局历史规划与人物规划按双层 GOAP 思路设计，历史引导只促成机会，不改写玩家决定与真实结果。

**AI 策略统一归游戏公共库 src/ai。** 先查 `npm run project -- ai` 与[职责边界](docs/ARCHITECTURE.md#公共-ai-与场景边界)。不同身份、兵种和任务允许不同策略。场景提供可知信息、地形、时间和动作执行，禁止在场景内另建决策循环。策略改动同时验证无场景决策、原入口和目标入口。不得让显示档位参与 AI 决策。

涉及战斗、兵种、角色动画、AI 或 LOD 时，加跑 `npm run project -- layers`，按[战斗分层](docs/ARCHITECTURE.md#战斗公共底座与分层验证)复核道馆、尾张、阵前精英、整军与烬关。逐层区分实际调用、共享数据与尚未接入的规则。纯镜头变化与仿真接管分开验收，不能用画面换模证明 AI、判定或伤亡已共用。四包核对用 `node tools/audit-combat.mjs --labs`。军团用 `npm run audit:armies`，同时保留练习胜利与敌方 AI 开启的 --contact 回归。涉及人物交接时对照战前、战中和回写后的身份与消耗，拒绝同一时段重复记伤。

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

- 新功能、原型和改版先运行 `npm run project -- ui 关键词`、`npm run project -- 3c`，按[界面与角色控制](docs/ARCHITECTURE.md#界面与角色控制)找最接近的玩家决策、内容、焦点、返回路径和真实组件。先用现有组件做代表场景。新增入口在登记表关联范例及差异，禁止在场景内另做同类面板、HUD、输入读取器、跟随相机或采样器。找不到同类界面时记录拟沿用的语言和组件，重大方向再讨论。
- 复验清洲界面先 `npm run build -- --career`，再 `npm run audit:ui`。涉及道馆、尾张或军团时按范围再跑各自实包回归。按真实读数与交互验收，原图、原型、自动测试与玩家验收分开。

- 后续设计或修改界面、场景、剧情镜头和战斗显示时，先读[项目美术设计语言](docs/design/VISUAL-LANGUAGE.md)和[顶层设计第六章](docs/design/README.md#界面美术设计原则)，对照清洲篇已选画面。旧版未通过提案和织丰原色试稿只供追溯。
- 贯彻「从古书走进战国」。查阅与比较用和纸、靛色书衣和绘札，空间、人物关系与动作交给三维场面。优先复用[无字图集](assets/career/README.md)、通用对白与道馆常驻 HUD。通用对白、现场控件、架势盘与表盘取自 [src/web/shared](src/web/shared/visit-field.js)。同时影响清洲、尾张或道馆的改动运行 `node tools/audit-combat.mjs --labs --career` 核成品。保持信息完整，精简重复文字和常规按键说明。用实际项目场景或中性背景评审。

## 可玩场景与动作

- 新做第三人称或俯视场景，先看 [道馆建模经验](docs/ui/SCENES.md)。记录了地标分区、可走范围、地表网格、相机、光照和四角回归方法。对应实现位于 labs/elements/hall.js。
- [剑术道馆与兵器研习](labs/elements/README.md) 在 labs/elements 独立构建。兵器与角色动作来自用户提供的本地 Motion Lab 导出，转换结果与候选包留在 Git 和 release 之外。普通切磋和原动作研习有独立入口。

## 动作与音效的本机参考库

- Taikou3d 新选动画、武器、碰撞、受击、移动和系统音时，优先检索用户提供的 `D:\BrainMaker\仁王资产解包分析`。先读该项目 docs 下的 13、12、10、11、07，再查 [本机检索与道馆适配记录](labs/elements/SOUND.md)。
- 每次记录选择理由、原始包号与资源编号、文件路径、适配方式和实际验证结果。检查骨架、重定向、根位移和实播。音效帧只用于对声，分支先分清变体和混音层。原库只读，按需选段，第三方素材限本机研究及原型，禁止入公共仓库或对外发布。

## 战斗音频交接

- 先查对应场景的构建脚本。空间混音复用 Astra 的 `@astra/engine/audio`。保留各场景现有选源，程序合成音色优化暂缓。
- [阵前](labs/front/README.md) 的 `labs/front/forge.py` 生成原创音效，`build.py` 打包 `original/*.wav`（22 类、66 条）。`research/` 仅供本机参考试听。
- [烬关](labs/emberfall/README.md#本机音包版) 在本机优先沿用《只狼》选段。`labs/emberfall/build.py` 只按 `local-audio/manifest.json` 校验和打包 15 类、32 条采样。近战选短格挡、刀甲碰撞，避免长尾敲击声。缺失时查 [素材恢复](labs/README.md#新检出与素材恢复)，不要静默回退到 `original/`。
- [元素实战](labs/elements/README.md) 的道馆用 `prepare-sound.py` 从上述总库选出本机小音包，沿用旧弹反、倒地等声音。十人战场在存在 `ninja.local.json` 时仍从《阵前》读取 blade、armor、evade、fall、charge、break 六条 0 号合成音。修改前核对实际入口。
- 本机音频、试听、混音和内嵌成品留在 Git 之外。《只狼》选段仅限本机研究与演示，对外发布前替换为原创或已获授权的音源并复核构建内容。


## 引擎同步

- 跨项目资源统一从 [D:\Astra\ResourceLibrary](file:///D:/Astra/ResourceLibrary/README.md) 进入。按需查阅[动作交接](docs/design/ASTRA-ANIMATION-HANDOFF.md)和[城镇交接](docs/design/ASTRA-TOWN-HANDOFF.md)。游戏构建锁定内容版本，运行时不依赖开发目录。

新增能力、修复通用缺陷或升级前，先读 [Astra 游戏工程约定](../AGENTS.md#新功能与-astra-同步)。开工与交接运行 `node D:\Astra\tools\astra.js status D:\AstraProjects\Taikou3d`，逐个核对主工程和独立 labs 入口。待提炼或待接入事项记在 [项目进度](docs/PROGRESS.md)，用 `- [ ] [Astra]` 标记。
