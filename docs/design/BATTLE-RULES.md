# 两场历史事件怎样运行 · 纸面推演

**事件之前的准备**见[全局与人物 GOAP 技术约定](SIMULATION.md)。本文的 requires 只检查实际成立的前提。全局规划产生的预期效果不能当作已发生的事实。

**历史倾向是生涯默认方向。** [历史引导与调试计划](HISTORY-PLAN.md)说明如何提前促成事件所需的局势、限制无依据的开战、在关键前提失效时放手，以及如何追查首次偏离。下文样例覆盖局势已形成时的事件阶段，不能单独代替逐季战略。

**[后台仿真、角色接管与玩家体验](LIVING-HISTORY.md)**　后文的离场专指人物实际离开。玩家离身只改变谁做决定，角色仍在原地继续行动。

[先看玩家经历](TWO-BATTLES.md) · [史料与现状](BATTLE-EVIDENCE.md)

**讨论提案，未实施。** 要检验的是，同一个人离开画面后仍能做事，同一个判断可能因为收信先后而改变，同一次交锋只能结算一次。

## 先看选择会怎样失效

若一条剧情线规定「京都失守，秀吉东返」，信忠提前脱离、毛利方拒和、秀吉早已不在备中，任何一项都能让整段失真。若只放人物自由活动，又很难让几位武将同时处在值得体验的历史压力下。

| 世界玩法 | 好处 | 代价和建议 |
|---|---|---|
| 史实重演 | 时间、敌我形势稳定，适合比较人物 | 适合固定过去、开局和史实对照。若要强求结局会吞掉玩家战果。建议偏离时记下分歧，另存重演，原局可继续 |
| 条件驱动的生涯 | 历史给出机会和各方理由，行动决定成败 | 推荐默认。需要写好机会消失后各方还想做什么，不能只写成功路线 |
| 更自由的沙盘 | 长生涯大幅偏离后仍可玩 | 同一组历史人物未必还能相遇。用现实存在的利益冲突继续，不强制补演缺掉的名场面 |

**组织方式也有三种。** 单线阶段表适合一支队的整备、接敌、撤出，难以表达同时发生的两地战况。全写事件图便于看条件，给每个在场者单开分支会把延迟与失联组合成大量重复节点。只让角色 AI 选目标容易产生意外，但策划难以检查为何重要人物一直没有行动。

建议让**事件写局势、人物选目标、战场裁定实际发生的事**。按地点或参与方分别记阶段，少数跨地影响走可追溯的事实与消息。行为树、效用评分或简单规则都可以驱动同一目标，不要求先定 AI 技术。

## 什么归谁决定

```mermaid
flowchart TD
 W[世界日历 人物 军势 道路 关系] -->|满足前提| E[历史事件给机会和期限]
 E --> G[各方目标和可采取的行动]
 K[个人已知和已接军令] --> D[玩家或NPC作决定]
 G --> D
 D --> O[本人行动 或 签发命令]
 O -->|有权 收到 仍能执行| S[军队与个人移动 接触 交战]
 S --> F[唯一事实 位置 伤亡 通行 控制]
 F --> W
 F -->|目击 传闻 更正| K
 F -->|局部阶段或机会变化| E
 F --> P[现场可见演出与事后评定]
```

| 对象 | 负责 | 不能越界的例子 |
|---|---|---|
| 沙盘 | 唯一日历、人物与军队所在、城池归属、通行成本和资源 | 年份到了不能复活一支部队 |
| 历史事件 | 谁有理由行动、哪些前提仍成立、什么变化要跟进 | 只提出攻入京都的机会，不能凭阶段直接把人放进寺院 |
| 战役 | 多支军势的一段连续行动，联结目标、会合、后援、撤退和多处交战 | 寺内战斗结束时，二条与备中各自继续 |
| 三维关卡 | 玩家始终操作本人。城镇、寺院和野战共用移动、骑乘、交互和战斗操作。发生交战时追加记录接触面、占据、伤亡和撤离 | 开战不重置角色或切换操作模式，停战不自动退出关卡 |
| 人物与任务 | 目标属于人物。主命有来源、对象、授权、完成标准和失效原因。主动行为也能产生战果 | 没领任务也可救下同伴。接令者能拒绝、改道、求援并被追责 |
| 演出 | 订阅目击事实，呈现旗号、喊声、队伍动作和反应 | 一句喊话不改变控制权。人离场就取消他的表演，不把他拉回来 |

**操控边界。** 玩家接管本人决策，原有下属继续执行最后有效命令。常用指挥是指队、指位置或可见目标、选意图，例如跟进、接替、守到友队通过。本人收兵器或转身需要时机。现场军令允许移动中下达，受击可打断喊令。镜头可短暂提示附近队伍转向，玩家推镜或遭遇威胁即归还视角。远处不可见消息只在抵达时显示来源、观察时刻、到达时刻。玩家参与正式对话时全局暂停，环境呼声与近身喊令建议实时进行。保护与突围的成败由实际行动决定。

**NPC 怎样决定。** 排除已倒下、不可达、无权调动的方案，再按本人知道的威胁、上级命令、对同伴或主君的责任和预计代价排序。例，如果护卫看见主将仍在身后，优先回身掩护。见友队接替才撤。若与主将失散，按约定地点会合，不能朝隐藏的真实坐标寻人。重大目标设改判条件，避免每帧改主意。对光秀，原有西进任务本来就成立，改变方向须有本人决定和可执行的军权。对秀吉，停战对象有自己的目标，知道己方能撤出与知道京都发生何事是两次判断。

## 一份数据怎样同时容纳两关

下例是**编辑用的局部数据样本**，不进运行包。事件定义不含哪位是玩家。开局档提供初始位置，连续生涯只查询现值。角色名用稳定编号，当年称谓另查。例中两次出现的 ieyasu 指同一人，1560 显示松平元康，1582 显示德川家康。

- `window` 是演示历史窗口，旧历。连续档已走出这个窗口时，不再强行触发同名事件。已启动的危机不会因跨日被清空。
- `requires` 是共用世界谓词，`cast` 依次为人、历史起点或区域、可调动范围、初始所知、意图。optional 只在身份和位置合理时绑定。未到者不能凭表演出现在现场。具名当事人不可替换，传令人等职能可以换人。
- `fronts` 每项为战区、所涉地点、可并行的行动阶段。`rules` 每项给触发、限制、机会或意图、结束条件。局部阶段可以跳过，先后不能从数组顺序推断。`settle` 说明检查什么和后续候选，实际写入根据事实逐项计算。
- `evidence` 对应[史料表](BATTLE-EVIDENCE.md)。地点细分、接触方案、所有目标与规则均为创作。角色初始所知是设计假设，不断言历史人物的心理。

### 永禄三年

```json
{
  "id":"okehazama", "v":1, "window":["1560-05-18","1560-05-20"], "evidence":["甲","乙"],
  "requires":[["alive","nobunaga"],["alive","yoshimoto"],["hostile","oda","imagawa"],["movingInto","imagawa.main","owari"],["canContest","oda","owari"]],
  "cast":[
    ["nobunaga","kiyosu","oda.field","forts_under_pressure","concentrate_and_counter"],
    ["yoshimoto","kutsukake_area","imagawa.main","advance_in_progress","secure_advance"],
    ["ieyasu","odaka_area","matsudaira","own_assignment","complete_order_and_preserve_unit"],
    ["mori_shinsuke","oda_column","self","local_flag","support_pursuit"],
    ["toshiie","owari","self","invasion_rumour","regain_recognition"]
  ],
  "optional":["ieyasu","mori_shinsuke","toshiie"],
  "fronts":[
    ["approach",["atsuta","zenshoji","nakajima"],["rally","advance","disengage"]],
    ["main",["hill","wet_fields"],["contact","counter","pursuit","regroup"]],
    ["south",["marune","odaka"],["contest","rest","hold_or_depart"]]
  ],
  "rules":[
    {"on":["observed","nobunaga","forward_clash"],"if":["available","oda.field"],"offer":["nobunaga","commit_or_wait","approach"],"until":["disengaged","oda.field"]},
    {"on":["threatened","imagawa.main"],"if":["canCommand","yoshimoto","imagawa.main"],"offer":["yoshimoto","rally_or_withdraw","main"],"until":["safe_or_incapacitated","yoshimoto"]},
    {"on":["received","ieyasu","main_news"],"if":["present","matsudaira","south"],"offer":["ieyasu","verify_or_move","south"],"until":["departed","matsudaira","south"]}
  ],
  "settle":{"when":["campaign_decided","owari"],"record":["commanders","control","cohesion","losses","witnesses"],"review":["mikawa_alignment","imagawa_regroup"]}
}
```

### 天正十年

```json
{
  "id":"honnoji", "v":1, "window":["1582-06-01","1582-06-02"], "evidence":["甲","丙","丁"],
  "requires":[["alive","nobunaga"],["at","nobunaga","honnoji"],["serves","mitsuhide","oda"],["canCommand","mitsuhide","akechi.field"],["canReachInWindow","akechi.field","kyoto"]],
  "cast":[
    ["mitsuhide","tanba_kameyama","akechi.field","west_order","choose_direction"],
    ["nobunaga","honnoji","oda.retinue","lodging_guard","retain_command"],
    ["mori_ran","honnoji","self","lord_last_seen","protect_lord"],
    ["nobutada","myokakuji","oda.heir_guard","own_retinue","preserve_house"],
    ["mori_shinsuke","kyoto_area","self","local_contacts","support_nobutada"],
    ["hideyoshi","bicchu_takamatsu","hashiba.field","siege_terms","secure_front"],
    ["ieyasu","sakai_area","tokugawa.escort","local_itinerary","return_safely"]
  ],
  "optional":["mori_ran","nobutada","mori_shinsuke","hideyoshi","ieyasu"],
  "fronts":[
    ["march",["tanba_kameyama","kyoto"],["depart","redirect_or_continue"]],
    ["temple",["honnoji","streets"],["alarm","encirclement","resistance","search"]],
    ["heir",["myokakuji","nijo_new_palace"],["hear","move","defend_or_exit"]],
    ["west",["bicchu_takamatsu","sanyo_road"],["negotiate","decide","redeploy"]]
  ],
  "rules":[
    {"on":["opportunity_open"],"if":["canCommand","mitsuhide","akechi.field"],"offer":["mitsuhide","keep_or_change_order","march"],"until":["out_of_reach","akechi.field","kyoto"]},
    {"on":["local_alarm","temple"],"if":["at","nobunaga","honnoji"],"offer":["nobunaga","resist_or_exit","temple"],"until":["left_or_incapacitated","nobunaga","temple"]},
    {"on":["received","nobutada","kyoto_news"],"if":["mobile","nobutada"],"offer":["nobutada","join_or_regroup","heir"],"until":["resolved","heir"]},
    {"on":["received","hideyoshi","kyoto_news"],"if":["engaged","hashiba.field","mori.clan"],"offer":["hideyoshi","negotiate_or_detach","west"],"until":["front_changed","west"]}
  ],
  "settle":{"when":["crisis_over","kyoto"],"record":["commanders","control","survivors","allegiance","unresolved_reports"],"review":["oda_command","coalition_response","west_return"]}
}
```

`requires` 全满足只开机会。玩家或 AI 继续西行且错过窗口，记未发生，关闭尚未生效的邀约。敌军真正转向、接近、被看到或发起攻击才会改变京都现场。上述京都区域仅作毛利新介的宽泛候选，确证二条战斗前不给他安排有史实断言的具体宿处。可选角色缺席时跳过绑定给他的规则，具有自主行动能力的人仍可凭一般规则行动。光秀若只接近、没有宣战，警戒可以提高，双方不自动开战。

### 一次命令和一条消息

下面为同一分歧的局部运行记录。数值为拂晓异响起算的模拟秒。除专题重演选择外，人物只能按自己接到的信息决定。

```json
{
  "run":"life7/b2/honnoji.1", "t":270, "definitionVersion":1,
  "front":{"id":"temple","phase":"search","owner":"scene.4","epoch":2},
  "fact":{"id":"f31","at":140,"kind":"left","actor":"nobunaga","from":"temple","to":"streets","seenBy":["attendant7"]},
  "report":{"id":"m8","topic":"kyoto_news","observedAt":110,"sentAt":127,"arrivedAt":245,"source":"observer3","recipient":"nobutada","path":["west_lane","junction"],"claims":[["outer_court","lost"],["nobunaga","unseen"]],"corrects":null},
  "belief":{"actor":"nobutada","at":245,"basis":["m8"],"subject":"nobunaga","status":"unknown"},
  "order":{"id":"o9","issuer":"nobutada","to":"oda.heir_guard","issuedAt":250,"receivedAt":254,"via":"voice","intent":"regroup","target":"nijo_new_palace","expiresAt":560,"abortIf":["route_closed","junction"],"status":"executing"},
  "action":{"id":"a12","order":"o9","unit":"oda.heir_guard","at":260,"kind":"depart","from":"junction"},
  "pending":{"id":"m9","topic":"kyoto_news","source":"attendant7","observedAt":140,"sentAt":155,"arrivedAt":null,"recipient":"nobutada","claims":[["nobunaga","seen_alive_at_exit"]],"basis":["f31"],"route":"east_lane","eta":330}
}
```

事实 f31 已存在，m8 的观察比它早，信忠既没有读到 f31，也没有被系统宣告父亲身亡。m9 到路口若找不到信忠，转询最后见到他的人，重新算到达时间。就算送到，也只证明第 140 秒见过本人。

## 把两份表各走一遍

**桶狭间，假设从信长出发后算起。** 数字只为检验先后，均为本局假设。

| 模拟时间 | 实际发生 | 知情与下一个动作 |
|---|---|---|
| 第 0 分 | 直属队出发，后队距会合处还有一程。丸根方向已交战 | 信长指定会合地，元康只知道本部进展 |
| 第 95 分 | 前队遭遇，一部分人退回 | 砦上看见的信长决定压上。后队没听到，仍前往会合处 |
| 第 110 分 | 骤雨削短视距。两队预计经过同一坡口 | 仍未相见，敌我图标都不穿坡出现。若直接擦过，只留脚印与目击记录 |
| 第 115 分 | 雨歇，斥候辨出敌军，双方一进一退。护卫回身 | 毛利新介留下接应。义元退到友队身后。交锋结束后才核对谁能继续追 |
| 第 122 分 | 一支退队误判主将阵亡，实际义元重新发令 | 误报和带有新令的部属各走一路。大高先收到哪一个取决于路况 |
| 第 150 分 | 元康若已撤走，新令需追赶。若留守，接应可能成功 | 今川保有一支可用主力，三河关系重新评估，不能排入必然独立的倒计时 |

重复同一开局，只改一项，若追兵抢先绕到护卫后方而接应未到，可能发生义元战死。只关闭他之后亲自签发新令的权力。既已签发的命令保留原时间，由接令方依据所知判断是否执行。各队按自己所见继续抵抗、撤离或等待继任。

**本能寺，接上面的运行记录。** 撤走一名近侍有可能影响两处战斗。若他在第 330 秒找到信忠，信忠可以再次改令，已经出发的前队却未必听得到。若路被封，二条仍按旧令布防。秀吉处另按离京者的观察与沿途交通推进，战斗早已结束，仍能改变西线停战、先遣出发与诸将归附。京都战斗收束时把未到消息交回世界队列，保留原事件出处。

| 只改一个条件 | 应可观察的差别 | 不允许发生 |
|---|---|---|
| 早有目击者将异常转向告知信长 | 信长能增派警戒、转移或不信。光秀可能失去原目标 | 命运照表强制宿寺 |
| 信长脱险，信忠未脱险 | 重新取得联系、争夺号令、重新考虑继承安排 | 以父亲生还复活所有人 |
| 信长亡，信忠仍掌兵 | 在世的信忠可争取诸将承认，秀吉要考虑响应谁 | 直接把主家拨给秀吉 |
| 父子皆亡，光秀获响应，秀吉又未脱身 | 其他军势可能先进入畿内，集结地点随之改变 | 无条件在山崎生成两军 |
| 玩家远在别国，或本局此前已改变势力 | 条件齐备时 NPC 自行行动。缺前提则缩减、变形、换成别的冲突或取消 | 为玩家补放全知过场或让事件无限等人 |

**后事逐条重查。** 两方敌对、均有军势且在山崎相遇才考虑原地会战。换地点则变形。秀吉被牵制，其他诸将主导则替代。光秀从未背叛则取消讨伐。这是候选内容的处理方式，不能由「某事件完成」代替政治条件。时间错过也不扣虚构的任务失败分。

## 沙盘与眼前这场仗怎样接上

1. **同一个钟。** [玩法模式控制流速与主动暂停](SIMULATION.md#时间流速与暂停)。沙盘战略显著快于亲身行动。玩家进入现场后，异地按同一段世界时长继续推进。正式对话及有效暂停时各地同停，界面、语音和表情可以继续。需要用时的养伤、军议、训练先显示将跨过的已知日期。不会为了让秀吉及时收到消息，把寺内三分钟换成备中两天。
2. **发现和交战分开。** 道路速度、负重、天候和队尾长度给出行军区间。检查两队沿途是否同时进入可接触区域，结合地形视线、侦骑和声音形成不同精度的所知。先见者可避开或跟踪。拦截成功、主动投入或被迫接战才建立战场。两人都未发现，仍可能近至突然遭遇。
3. **场地跟随沙盘。** 跨据点必须在沙盘行军。攻城沿用据点原场景及其设施状态。野战从实际接触区地形、地表材质、植被类型、附近建筑与据点动态生成，历史重点地段可手工校准。把路、田、坡、院口及相邻出口对应到世界通路。已到的队按来向、行军纵深、警戒和疲劳落位，未到的队沿原路赶来。狭巷容不下的队尾仍在街上。方位与距离可以压缩，先后、遮挡和道路连通性要保留。
4. **一次只允许一个地方改同一人。** 人物、分队和设施各有稳定 ID。入场在同一时刻交接执行权和版本，原沙盘不再推进已交出的队。分兵先拆实有人数、物资与名单。若两场争抢同一援军，以实际行程和有效命令决定去向。相邻战线重叠时合为一次接触或经共用出口逐队移交。
5. **离场、返场。** 本人必须能从实际出口走出，也可因受伤被抬走。留下的人按接替或最后命令继续。交还位置、名册、伤势、士气、队形、疲劳、火情、通行、目标、在途命令及战斗进度。重新进入从当前状态接手。关掉页面只相当于中断并恢复存档。
6. **战果和评功分开。** 位置、伤亡、俘虏、库存、控制权立即按事实写一次。某个主将失联不自动触发继承。获救、突破、退却等事迹记参与者、受益者、见证与时地，等证据到场再评功。相同战果不能因多个事件监听而重复奖赏。本人受伤可降为随队，失去指挥时由在场继任者接手。阵亡可结卷或选仍在世者续演，所知、武艺和私交随新人物自身。
7. **收束。** 接触双方均脱离、降服或一方失去持续作战能力时结束该接触。主攻结束、追逃稳定且各战区已结束或交还独立目标，才结战役。先前机会若过期且无人行动，直接记未发生。后续消息、更正和政治争端可另行延续。

### 远处怎么算，怎样发现算错了

**第一阶段已定范围。** 远方战斗持续简化推演，允许中途增援、改令和撤退。具体算法仍待验证。沙盘快进也要按世界时刻处理每次变化，现场接管沿用已经形成的阵线与损耗。

远处也用原部队的目标和道路，每次推进到最早的会合、天气变化、命令到达、阵线突破或撤退节点。将正面能同时交战的人数限制在当前地形宽度内。比较接敌人数、训练、气力、士气、侧翼、指挥和后续接替，决定能否前推、何时换列、谁暴露在危险中。伤亡只能从实际接敌或被波及的人中扣。具名人物有自己的位置和掩护，不能按剧情表抽死。

例，某段路一次容 4 人并列，守方 12 人中 4 人在前，退路每轮可过 3 人。守住两轮，后方 8 人至多先过 6 人，至少还有 2 人和前面 4 人在这一侧。此时切到近景不能把 12 人都刷到对岸。玩家多顶一轮，余下 2 人才有机会脱离。这是纸面守恒例，非实测数值。

**一致性分两层。** 相同时间和输入，名册、消息因果、通路容量、不得重复伤亡和不得瞬移必须严格一致。真实近战与简化模拟不保证逐刀同果。用无人干预的近景与远景对照多组相同初局，比较脱离时间、主将生还率、伤亡分布和据点得失。若切远景总能保主将，或反复进出能洗掉败势，先查宽度、暴露与接替判定。尚无误差数据，不承诺一致率。

## 存档、重演与策划制作

存档包含世界分支、内容版本、时间、随机流、实体当前执行方和交接序号、局部阶段、命令、消息及各人所知、未完成动作、已结算事实和奖励记录。使用「世界分支＋接触编号＋事实序号」识别一次事实，评功另以事实、受益者和授予方去重。用交接版本拒绝旧场景迟交的结果。读档恢复原序号、控制者及对话暂停状态。同一时刻换人继续本局，不开新分支。只读回放查看原经过，回到过去重新决策才另开分支。

策划制作下一场时，先在地图上放好有依据的初态和不能违背的过去，写出两方想做什么、谁有权、谁缺什么消息。再为每处接触写到达、阻碍、撤离和过期条件。最后补能被打断的表演、个人评功与史料对照。由同一份数据查看时间线、个人所知和事件依赖。先走无人参加、迟到、主角提前离开、关键人缺席、相反战果、在途存读六条纸面路线，再决定是否值得做场景。

**分工。** 太阁项目掌握身份、命令权、战争与政治、地名和时代、路程换算、消息可信度、战斗手感、场景任务、NPC 动机、史实与评定。现有 Astra 锁包已公开 simulation 的固定步、随机与追踪，以及 navigation、controls、animation、audio 等入口。后续若确需通用快照或跨区交接，只向 Astra 提出「给定时刻、实体、版本、快照，交接一次，重复交接不生效」的验证问题。跨区存读已有[待查记录](../PROGRESS.md)，本稿没有发起引擎开发或升级。
