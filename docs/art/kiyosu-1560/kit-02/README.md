# 清洲 · 从町街到堀桥，再进城门

[九个机位与前后对照](index.html) · [步行](../../../../dist/sortie.html?walk=kiyosu) · [谷地](../../../../dist/sortie.html?walk=valley) · [沙盘](../../../../dist/sortie-world.html) · [第一次实走](../kit-01/README.md) · [洛东目标](../RAKUTO-GOAL.md)

**2026-12-26　开发样区，仍在制作。** 从井边向北走，在桥前先向左让出四米。这里能同时看清檐下挑出的梁、桥板搁上两岸的位置、墙脚遇水处和门后主屋。沿桥中向右看水，走进门再回头。战斗中，门外拦截、桥上接应和堂前接报共用这条路线。

![从南岸斜看清洲城门](banks/bank.jpg)

## 对照与缺口

| 站在哪里 | 原图 | 这次能看见什么，哪里还露出破绽 |
|---|---|---|
| 南街到主屋 | [南街](walk/kiyosu-road.jpg) · [染铺](walk/dyer.jpg) · [土间](walk/crossing.jpg) · [俯视](walk/inside-above.jpg) · [巷](walk/backlane.jpg) · [井边](walk/well.jpg) | 穿店从背后出来，回到街上绕井。地块仍像独立摆放的房屋，户与户之间缺边界、排水与作业痕迹 |
| 桥头向北 | [上轮](../kit-01/gate-new.jpg) · [本轮](walk/gate-new.jpg) · [稍靠前](banks/across.jpg) | 双橹改成单侧木望楼，增加出挑斜撑、岸石收口、钉头与板缝。石块仍太齐，木色偏新，门、桥、主屋一线到底 |
| 桥心向东 | [一](banks/channel.jpg) · [二](banks/ripples.jpg) · [俯视](banks/cross.jpg) | 桩石两岸、树影与涟漪，河道远端接到裸坡，缺水路延伸和沿岸生活 |
| 城内向南 | [回望](banks/inside-gate.jpg) · [庭](walk/court.jpg) · [阶](walk/steps.jpg) · [堂](walk/audience.jpg) · [侧视](walk/side-wall.jpg) · [回町](walk/return.jpg) | 过门、登阶、进堂、折返。堂内眼高约 2.50 米。城内只有前庭和主屋一段，缺外郭层次、守备空间、室内陈设与人物 |
| 谷地向北 | [入口](walk/valley-road.jpg) · [横屋](walk/valley-turn.jpg) · [井边](walk/valley-square.jpg) · [馆前](walk/valley-hall.jpg) · [馆内](walk/valley-interior.jpg) | 右转绕行，三段缓坡共升 2.14 米。入堂后眼高 4.65 米。山体轮廓与远景植被还粗，缺谷地当地的职业与宅地特征 |

同路线实走会有少量停步和头部起伏差异。只有两张水纹图的记录机位完全一致。[水岸机位](banks/cameras.json)与[两镇步行机位](walk/cameras.json)中的 x、y 指东和北，eye 依次为东、高、南，单位米。城镇地图北为上。人眼使用 follow 模式下的步行视点。固定白昼，垂直视场 57°，1100 × 650，像素比 1。两张桥心图的水区 x 470–689、y 200–254，约 7.19% 像素至少一个颜色通道相差超过 8。静态参照 x 180–369、y 95–149 为 0%。这只能检查水面是否变化，JPEG 差分不能判断自然度。

## 史实如何影响制作

[清须市发掘简报，第 6 页](https://www.city.kiyosu.aichi.jp/shisei_joho/koho_kiyosu/back_number/koho2021/kohokiyosu_202107.files/zentai.pdf#page=6)区分信长时期和天正地震后信雄改筑。调查区改筑前的区划沟旁有间距约 1.5 米的柱穴列，提示板塀等地界设施的可能性。这条材料用来指导宅地边界。把这个柱距直接当桥桩间距，或据此确定南门和城堀位置，都超出证据范围。

[爱知县埋藏文化财中心《清洲城下町遗迹》第 50 集](https://sitereports.nabunken.go.jp/files/attach/32/32384/1108_1_%E6%B8%85%E6%B4%B2%E5%9F%8E%E4%B8%8B%E7%94%BA%E9%81%BA%E8%B7%A1.pdf#page=11)提示低地内部的微地形差异。清洲保留低平街面，谷地才使用连续台地。木桥的宽度、带栏形式、单侧望楼、整面石砌护岸均为试战设计，尤其连续高石面有年代误读风险。下一轮试做土坡、木桩护脚及仅在桥台局部用石的版本，并保留水际回看。

洛东的[总览](D:/BrainMaker/鬼武者/RAKUTO/RAKUTO_Town_Overview.png)用来检查水系在街区中的延续性，[000 区](D:/BrainMaker/鬼武者/RAKUTO/area100_000_ground_eevee_preview.png)用来检查檐下纵深、邻栋咬合与地面接触。这里只链接本机研究资料。还缺相近眼高和焦距的参考配对，未判定达到洛东品质。

## 地形和桥的拼装边界

1. [地形](../../../../src/web/towns/ground.mjs)用 Astra 高度场，以 0.5 米间距取 129 × 193 点。先在地表定宅地平台，再放[建筑和入口](../../../../src/web/towns/plan.mjs)。房基四角须等高，入口和平台高差小于 2 厘米。谷地西侧坡起点错开后门。新宅地跨越坡段时，先改整地范围或朝向。
2. 清洲河床底 −1.68 米，水面 −0.46 米，桥面 +0.12 米。Y 7 至 13 是水岸带，桥跨 6.4 米，27 块桥板。桥面半宽 2.84 米，栏柱中心离中线 2.69 米，柱半宽 0.092 米，半径 0.39 米的角色中心最多偏移约 2.21 米。门内进一步收窄。栏挡脚步，允许守卫观察对岸，关闭的门挡视线。
3. [桥岸构件和水面](../../../../src/web/towns/moat.mjs)读取同一组尺寸，波场沿用 Astra 的 128 分辨率纹理，Three Reflector 另画 640 × 384 倒影。场景切换、贴岸俯视、桥上低头和门内回看要分别验。河道中线、门和桥的朝向仍绑定清洲，未验证任意转向、多座桥或多段水道。谷地复用了地形与建筑，不计作跨镇水系复用。

## 同一封军报，四次操控

从沙盘[选择出发](battle/moatmap-ready.jpg)，在 206 [进入试战](battle/moatmap-battle.jpg)，[送达](battle/moatmap-result.jpg)后[返回 81](battle/moatmap-back.jpg)，再点选鸣海抵达 82。另从试战入口依次按键完成四人目标，以下为[该次战报](battle/reports.json)的游戏用时。

| 身份 | 操作及结果 |
|---|---|
| [木下藤吉郎](battle/water-runner.jpg) | 持报疾跑，桥上突进，11 秒[送达](battle/water-runner-end.jpg) |
| [弥七](battle/water-warden.jpg) | 开门后[出桥](battle/water-guard.jpg)拦截追兵，16 秒[保住传令者](battle/water-warden-end.jpg) |
| [横井](battle/water-hunter.jpg) | 从侧面拦截，拾起掉落的军报并向南撤退，10 秒[夺报](battle/water-hunter-end.jpg) |
| [织田信长](battle/water-lord.jpg) | 下令近卫出援，16 秒[接报](battle/water-lord-end.jpg) |

试战为演义。以上是单次结果，角色仍用简模，开门还缺完整动作。尚未覆盖拥堵下的多次撤回、动态改路和实体手柄。

## 复验

在项目根目录运行。步行与按键脚本需要 Python、websocket-client、Chrome，必要时设 CHROME_PATH。截图与记录写入打印的临时目录。实际按键依赖机器速度，超时要回看现场。

```powershell
npm run build -- --sortie
node --test tests/town-water.test.mjs tests/town-kit.test.mjs tests/sortie.test.mjs tests/kiyosu.test.cjs tests/town-link.test.cjs tests/travel.test.cjs
python -B -u tests/town-walk.py
python -B -u tests/town-walk.py --banks
python -B -u tests/town-walk.py --roles
```

39 项通过。开发构建 sortie.html 的 SHA256 为 `7cd422794060985b7afd046c3f8a23ae210547ef8854bd881f708a5985b4bc08`。本机 Chrome，前次 WebGL 报告为 RTX 4060 Ti / ANGLE D3D11。水岸末段 596 个浏览器帧间隔，中位 16.7 毫秒，P95 16.8，最大 33.2。常规两镇末段 P95 均为 16.9。水岸初入场第二帧间隔约 567 毫秒，有停顿。桥前 128 次绘制、763820 个三角形，桥心俯视 262 次、786984 个，含 Three 倒影与主画面，不含原始波场通道。浏览器帧间隔无法代替 CPU / GPU 分项、低配和长时驻留测试。原 206 步行街未合并，独立 Town 检查仍为 BLOCKED，本样区未发布。
