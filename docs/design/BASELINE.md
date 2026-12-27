# 项目定稿与验收索引

每次开工按任务查对应正文与实际调用点。用户最新明确要求优先，其次是[顶层设计](README.md)和对应已定条目。实验、旧交接、截图中的临时界面和本机试调参数都不能自行覆盖定稿。发现冲突先查当前代码和[进度](../PROGRESS.md)，普通技术偏差在已授权开发范围内修复。管理审计期间只复现、登记。重大新选择才请用户决定。

| 涉及内容 | 已定约束 | 实现与核对入口 |
| --- | --- | --- |
| 简洁优雅与体验图 | 先用三种主要形态、五类常用界面和四种节奏组合体验。每次控制交接同时画角色、镜头、操作、听觉和下一步，先验证能否复用或省去。 | [简洁与复用](README.md#简洁与复用) · [体验图怎么画](PLAYER-EXPERIENCE.md#体验图怎么画) |
| 任意时代、任意主君、任意角色 | 任何人均可作为玩家。按当下处境和实际关系决定玩法。每段先做换时代、换主君、换效忠关系、换扮演者的对照。历史人物样例不能限定可玩名单。 | [任意人物怎样代入](PLAYER-EXPERIENCE.md#任意人物怎样代入) · [跨人物验收](CORE-IMPLEMENTATION-PLAN.md#换人验收) |
| 最高开发纲领 · 先图后代码 | 开发者先把玩家逐段看到、听到、判断、操作、选择、停手和后果画全，走查分歧、衔接与下一目标后才进入对应设计和实现。流程已定，具体体验图供评审。 | [最高开发纲领](README.md#最高开发纲领) · [两场体验图](PLAYER-EXPERIENCE.md) · [分阶段实玩用例](CORE-IMPLEMENTATION-PLAN.md#从体验图到实玩) |
| 玩家视角与玩法验收 | 从普通入口核对人物能感知的局势、行动动机、实际选择、局势变化与后续目标。日志、后台推演和自动测试只能证明相应的工程行为。 | [玩家反馈与五个验收问题](README.md#玩家视角与玩法验收) · [当前体验与工程进度](../PROGRESS.md) |
| 同局、AI、历史 | 接管同一人，人物受所知与职权约束。势力、军团、部队、个体分层执行。历史引导只创造机会。 | [同局接管](LIVING-HISTORY.md)、[历史开发顺序](HISTORY-PLAN.md)、[尾张仿真](OWARI-SIMULATION.md)、[事件](BATTLE-RULES.md) |
| 时钟、沙盘、调试 | 同一世界和时间，调试默认隐藏。可观察的选择、执行和结果才构成玩家路径。 | [时间与暂停](SIMULATION.md)、[尾张交接](OWARI-HANDOFF.md)、[沙盘](../../src/web/sim/desk.mjs) |
| 军令与人物所知 | 签发、送达、接收方决策、执行、回执和实际抵达分别核对。主将只能依据已知事实行动。 | [组织与指挥](SIMULATION.md#组织与指挥)、[传令](../../src/web/sim/signals.mjs)、[在途与回执](../../tests/orders-package.test.mjs)、[演练](../MANAGEMENT-HANDOFF.md#军令演练) |
| 大规模野战与攻城、守城 | 野战继承沙盘接触地的环境，攻守沿用平日据点的门墙、通路与设施状态。三维现场统一操控本人。实验场兵种配比、器械和胜利条件均非定稿。 | [据点与战场](README.md#已确认的宏观方向)、[原型与主线边界](../ARCHITECTURE.md#大规模野战与攻城)、[阵前](../../labs/front/README.md)、[烬关](../../labs/emberfall/README.md) |
| 沙盘部队实体 | 已知部队要在三维地图上看得见，可点选，能分辨统领、队列与行止。名牌和定位点仅作辅助。远景可减员，过时情报不得透露真实移动。 | [队形](../../src/web/sim/formations.mjs)、[地图人物](../../src/web/world/map-cast.js)、[部队回归](../../tests/owari-companies.test.mjs) |
| 新界面与 3C | 先对照清洲 26 个环节，保留内容、操作、焦点与返回。明确键鼠和手柄路径，跟随、姿势写入与设备选择复用公共模块。 | `npm run project -- ui`、`npm run project -- 3c`、[接入规则](../ARCHITECTURE.md#界面与角色控制) |
| 美术与人物 | 从古书走进战国。和纸、靛色书衣、无字图集，空间和动作交给三维场面。先查已有角色和通用兵，按身份选模。缺素材明确报错，禁止静默替换成方块人。 | [视觉语言](VISUAL-LANGUAGE.md)、[场景](../ui/SCENES.md)、[图集](../../assets/career/README.md)、[尾张选模](../../tools/owari_cast.py) |
| 选人与据点交互 | 主角选择保留 B 的五人横排和三维构图。抵达据点后选项、交易和返回留在左栏，右侧保持实时沙盘与镜头。旧稿配色和已废弃任务不得随交互一起恢复。 | [选人评审](hero-study/README.md)、[界面原则](README.md#界面美术设计原则)、[地图入口](../../src/web/world/world.html)、[复用决策](../ARCHITECTURE.md#每次修改的复用决策) |
| 个人现场，包括新原型 | 清洲町内与道馆为共同参照。跟随和斜俯视，移动、冲刺、镜头、接近交谈、焦点确认与返回。键鼠与手柄一致，常规键位收进按需帮助。 | [清洲现场](../../src/web/shared/visit-field.js)、[道馆实装](../../labs/elements/raid.js)、[输入映射](../ui/night-raid/controls.js)、[通用对白](../../src/web/shared/utterance.js) |
| 个人近战的归属 | 场景调用共用规则。先沿输入、动作、接触、结算和回写查实装。尾张开场信长持刀，接近可交谈人物有 F 提示。 | [模块与验收](../../src/combat/README.md)、[交手结算](../../src/combat/exchange.mjs)、[跨场景测试](../../tests/combat.test.mjs)、[实模测试](../../tests/owari-dojo.test.mjs) |
| 战斗 | 左上生命精力，左下手持、技能、道具，右下架势轮。锁定、切敌、轻重击、防御、弹反、闪避、架势和技能要有真实反馈。无残心，破防锁零精力，起身后自然恢复。 | [道馆](../../labs/elements/README.md)、[架势轮](../../src/web/shared/stance-wheel.js)、[血条与锁定](../../src/web/shared/dojo-hud.js)、[战斗记录](../../labs/elements/COMBAT-PASS.md) |

## 交接检查

**目标与实装分开核对。** 上表列的是应遵守的约束。尾张个人近战实际支持范围与问题以[逐项审计](../COMBAT-AUDIT.md)为准。接入方先列原玩法的完整行为链，再核目标场景。检查 `node tools/audit-combat.mjs` 的异常和未关闭项，禁止用其他测试通过代替。

1. 用 `npm run review:reuse -- 关键词` 查实际调用和应复验的行为。从[登记表](../registry.json)查原入口和目标，按[登记与复核](../ARCHITECTURE.md#登记与复核)列明差异、未接功能和证据。定稿维护对应正文和回归。管理核查不重建覆盖原包，军令可跑 `npm run audit:orders`。下列构建和实玩步骤适用于相应功能开发。
2. 共用战斗改动运行 npm run test:combat，包含两个实验场浏览器检查与尾张实玩回归。军团和跨入口改动加跑 `npm run audit:armies` 与 `node tools/audit-combat.mjs --labs`，涵盖练习胜利、开启敌方 AI 的近战、攻城、烬关及实际模块指纹。其他改动运行 `npm run test:core`。尾张另跑 `npm run test:owari` 和 `npm run build -- --owari`。构建会先执行[现场回归](../../tests/owari-interaction.test.mjs)。这只能检查已覆盖的接线与行为。
3. 尾张本机运行 `npm run test:owari:play`，自动构建、生成本机检查点、离线启动 Chrome 并输出临时截图目录。可通过 `OWARI_SHOTS` 指定目录。由正常入口检查驻军、行军、旗帜和人物点选、接敌队形、角色、两种视角、焦点、对白与取消、进军、交锋、存读和返回同局。对照实际截图，检查遮挡、文字、输入和状态是否一致。
4. 在对应能力或专项清单记录自动检查、本机画面、实体手柄、玩家验收和发行边界。在[进度](../PROGRESS.md)顶部留未关闭项入口。发行另按[仓库约定](../../AGENTS.md)执行。
