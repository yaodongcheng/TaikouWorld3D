# 太阁世界 · 游戏仓 Git 维护方案

目标远端为 [yaodongcheng/TaikouWorld3D](https://github.com/yaodongcheng/TaikouWorld3D)，本地游戏根目录为 `D:\AstraProjects\Taikou3d`。[Astra 资源管理](file:///D:/Astra/docs/resource-library.md) 负责公共资源，游戏仓负责把玩法、程序化美术、数据和依赖版本组合成一个可验证的版本。

**当前基线**　GitHub 从独立的源码快照起步，本机保留旧历史。日常使用 `main` 和短分支。先用 `git status -sb` 与 `git remote -v` 核对当前工作区。下文的首次迁移流程仅供追溯，日常更新不需要重新初始化。

### 新检出与本机恢复

生涯评审图路径由环境变量 `TAIKOU_CAREER_ART` 或游戏根下的 `.local/career-art.txt` 指定，两者都没有时使用 `.local/career-art/`。这些路径只在本机配置。

1. 在游戏根目录执行 `npm ci --offline --ignore-scripts --no-audit --no-fund` 和 `npm run test:core`。运行 `npm run project` 核对各入口锁定版本、代码包和接续信息。核心测试显式使用无素材夹具。真实街区另按 [Astra 建筑恢复](file:///D:/Astra/docs/settlement.md) 从受控备份恢复 architecture.lock.json 的两项依赖，执行 `npm run test:town`。三个实验入口保留各自的锁文件。[自动检查](../.github/workflows/core.yml) 仅检查不依赖外部资产的规则。
2. 有授权的工作站可从自己的备份按原相对路径恢复本机输入。城镇图录需要 `assets/town/catalog.json`、缩览及 `assets/materials/`。沙盘需要 `assets/world/` 下的地名与路线数据、地表和海图，以及 `docs/worldmap/settlements-1560.csv`。生涯预览还需要 `src/web/career/text.json`、`book-ja.json` 和 `assets/career/washi.webp`。截图、资料及本机索引分别留在原目录和 `docs/.local/`。
3. [实验场恢复说明](../labs/README.md) 对应 `labs/inputs.json`、道馆与动作来源。恢复 `labs/elements/atlases/` 的图片、原本机转换结果和资源目录后，核对 `resources.lock.json` 的指纹。锁文件不能还原实体。先核对依赖，避免覆盖现有输入。
4. 完整游戏检查继续执行 [README](../README.md#构建与验收) 的候选与独立验收流程。下文原始盘点的数字和忽略草案只描述首次迁移前的情况，实际以 [.gitignore](../.gitignore)、[labs 白名单](../labs/.gitignore) 与对应入口的锁文件为准。

## 1　首次推送的判断依据

首次盘点以本地 `main` 的 `75d36d1` 加当时工作目录为准。远端只读查询成功，未返回 HEAD、分支或标签。仓库可见性未核实。正式操作前重新检查，若已有内容，先取得并审查远端基线，从远端分支接入。不要覆盖远端。

| 盘点对象 | 结果 | 对首次同步的影响 |
|---|---|---|
| 本地历史 | 14 个提交，历史中最大的单个文件约 1.18 MiB | 历史风险来自内容归属，文件体积小也要审查 |
| 参考图录 | `28c0f33` 已含 `assets/town/000.webp` 至 `155.webp` 及目录 | [项目说明](../README.md#内容与来源) 限定本地使用。新提交删除或增加忽略规则，旧提交仍携带图像 |
| 当前工作目录 | 319 个已跟踪文件，53 项修改，暂存区为空。新建本方案前另有 600 个未跟踪文件，约 378.03 MiB | 只取 HEAD 会丢新工作。整目录暂存会纳入参考资料和预览 |
| 其中 `input/` | 43 个文件，130.33 MiB | 包括高清底图、第三方 UI 图集，留在本地 |
| 其中 `docs/` | 289 个文件，142.02 MiB | 拆分文字设计与图像、录屏、离线参考册。检查指向私人目录的链接 |
| 其中 `assets/world/` | 89 个文件，95.72 MiB | 先按依赖和来源分目录核对。地表分片约 86.24 MiB，不能把全部 JSON、压缩包一概纳入 |
| 源码目录里的素材 | `src/web/journey/karuta.png`、`kiyosu.png` 合计约 7.08 MiB | 目录名不能证明内容可上传，还需检查 JS、HTML、JSON 和压缩载荷 |

数字是本次快照，按文件字节统计，不等于 Git 传输量或发行包大小。尚未逐项证明所有文件的分发许可。

## 2　按实际用途决定入库

| 去向 | 太阁项目中的例子 | 维护方式 |
|---|---|---|
| 游戏 Git | `src/scene/`、`src/web/` 的代码、着色器、手工模板、`kiyosu.json`、事件规则、关卡约束、程序化构件参数、种子、手工覆盖、生成与校验脚本 | 生成器、配方、参数和对应回归一起提交。能由输入稳定重建的网格、图集、页面留作产物 |
| 游戏 Git | `package.json`、锁文件、`requirements.txt`、经检查的各入口 `vendor/astra-engine-*.tgz` 和根工程离线开发依赖 `vendor/acorn-8.15.0.tgz`（MIT，随包附许可）、测试、可公开的文档 | 提交当前锁文件实际引用的代码包，保留版本不可变。Three.js 由 npm 锁定，不提交 node_modules 或页面里的内嵌副本 |
| 逐件批准后入 Git | 游戏独有的小型原创图标、调色表、可共享的地名与路线数据、无法合理重建的小图 | 确认创作者、来源和许可。提交能用的最小文件，保留必要署名。可复用的大型资产另走资源库 |
| Astra ResourceLibrary | 可共享的高精动作、骨架、建筑构件、PBR 材质和共用音效 | 游戏只锁定逻辑 ID、版本、哈希、依赖和实际选段。当前已有[动作与角色锁](../resources.lock.json)、[建筑锁](../architecture.lock.json)。指纹不含素材实体，余项见[进度](PROGRESS.md) |
| 本机资料与备份 | `input/`、旧缩览、`dojo-local/`、`labs/front/assets.json`、`labs/emberfall/cast.json`、原始工程与受限转换数据 | 原位只读引用。新机器仅从有权使用的来源恢复。游戏独有的大型原作另做受控备份，无需搬进公共库 |
| 本机产物与发行 | `dist/`、`candidate/`、`release/`、labs 下生成的页面和截图 | 不进源码历史。正式包经原独立验收及内容审核后单独发布。发布版本关联游戏提交、引擎版本、资源锁与包校验值 |

**用 Three.js 做程序化美术的提交单位。** 改町屋屋檐时，把造型算法、尺寸参数、材质引用、种子和一项檐下通行测试一起保存。生成的 100 间房只需记录布局、实例变换和特殊修订。若必须依赖独有贴图，模型可重建不代表贴图也可重建，仍需登记这张贴图的来源与恢复方法。区分 Git 历史大小、开发磁盘占用和成品压缩体积。

## 3　首次建立 GitHub 基线

1. **保全三个部分。** 在源码目录之外保存当前 Git 历史、未提交工作目录和本机独有资产。可用 `git bundle create <备份文件> --all` 保存引用可达的历史，随后 `git bundle verify <备份文件>`。bundle 不含未提交、未跟踪和被忽略的文件。这些文件单独按路径与校验值备份。已有城镇 ZIP 与动作指纹清单都不能替代整仓恢复。备份只留在受控位置，抽样恢复后再切换。
2. **在独立目录建立新基线。** 复查 `git ls-remote --symref https://github.com/yaodongcheng/TaikouWorld3D.git HEAD 'refs/heads/*' 'refs/tags/*'`。空远端可在新目录克隆后建立 main。不要克隆旧本地仓作为新仓，也不要复制原 .git、关联旧分支或发布旧标签。若远端已有提交，保留其历史，在新分支上导入。
3. **按清单取当前磁盘文件。** 从现有工作目录逐文件选取源码、手写模板、已审核数据、构建工具、锁包和测试。优先覆盖已验证的最小测试集。核对根工程和三个 labs 的入口。检视文本中的本机路径、凭据、整段编码数据、资产清单及来源。检查代码包内部清单。严禁将本机研究 ZIP、个人目录或密钥放入新仓。复制前先确认每个目标路径无冲突。
4. **首次提交前审查。** 按明确路径暂存。用 `git diff --cached --name-status`、`git diff --cached --stat` 和 `git diff --cached --check` 检查。另列出二进制、压缩包、子模块与链接，逐件确认。新仓第一次提交就应满足可上传条件。若候选提交夹带受限内容，重建干净候选，避免用后续删除掩盖旧内容。
5. **用干净检出做验收。** 在另一临时目录检出新基线，不访问原项目的 node_modules，运行下列第一层测试，再从受控来源恢复本地输入，复查实际入口。确认缺包会明确列出缺项。用 `git log --oneline --all` 和 `git rev-list --objects HEAD` 核对拟推送分支中所有历史路径和对象，复查所有待发内容。
6. **经授权只推送新 main。** 在干净新仓确认 origin 指向上述地址。首次仅发布明确的 main，避免推送所有分支、旧标签或镜像。核对远端提交。旧工程在本机归档，保留恢复记录。切换正式工作目录前关闭正在读写的工具，核对本地输入和 agent 路径。GitHub 与日常开发使用同一新历史，避免长期手工往返同步。

若必须保留每条提交的作者、时间与演变，可另在隔离副本逐提交清理历史并重新验证。当前仅 14 个提交且大量工作尚在工作目录，优先采用上面的新基线方案。

## 4　忽略策略草案

以下为**新基线的增量草案**。沿用现有根目录规则及 [labs 白名单](../labs/.gitignore)。先对比迁移清单，避免遗漏不能再生的输入。此处未修改工作目录的规则。

```gitignore
# 本机输入、输出及个人配置
/input/
/dist/
/candidate/
/release/
/.local/
/ResourceLibrary/
.env
.env.*
!.env.example
*.local.json
node_modules/
__pycache__/
*.pyc

# 本机参考图与地表产物
/assets/town/*.webp
/assets/world/*.gz
/assets/world/surface/*.gz
/src/web/journey/*.png
/docs/**/*.png
/docs/**/*.jpg
/docs/**/*.mp4
/docs/design/reference-study/

# 美术工程与大型交换文件，明确审核后再逐件放行
*.blend
*.psd
*.fbx
*.glb
*.gltf
*.exr
*.dds
*.wav
*.zip
```

- 规则只处理新文件的默认发现。已有跟踪项仍会进入提交，不能用忽略规则证明内容可上传。为每个拟放行的例外登记理由。用 `git check-ignore -v --no-index -- <路径>` 复核优先级。
- 保留 `.gitattributes` 现有文本 LF 规则，按实际入库类型添加 `*.webp binary`、`*.gz binary` 等，防止换行转换破坏数据。Git LFS 暂不启用，未来仅对明确允许上传且需要跨机共同编辑的大文件评估。它无法解决素材使用范围问题。
- 方案建议单文件达到 1 MiB 时提示复核，新增大于 5 MiB 的文件先说明来源与不能再生的原因。两项仅为项目审查建议，不是 GitHub 限制。体积再小的受限文件也排除。

## 5　按依赖分层验证

**本次临时目录实测。** 下表为针对当前工作树的独立实验，没有配置 GitHub Actions，也没有验证新仓完整构建。A 计数包含在 B 内。

| 层次 | 最小条件 | 已核对结果 |
|---|---|---|
| A · 核心逻辑 | 根 package 与 lock、0.15.0 引擎包、`towns/plan.mjs`、`towns/ground.mjs`、`sortie/rules.mjs`、`sortie/kiyosu.json`、`career/volume.js` 和四份测试。合计 12 个文件，105,111 字节 | 27 项通过，无贴图、动作、Three 安装或场景预览依赖 |
| B · 增加沙盘数据 | A 加 `src/web/world` 与 `src/web/career` 的 JS、`assets/world/world.json`、`assets/world/settlements-1560.json`、`docs/worldmap/settlements-1560.csv` 和四份测试 | 共 38 项通过。先确认数据来源允许上传，否则该层留本机 |
| C · 本机地表 | B 加 `assets/world/surface/far.gz`、`assets/world/fields.gz`、`assets/world/main-roads.gz` 及行军、水面测试 | 另 13 项通过。此前仅有 B 时行军测试缺 far.gz，已确认原因 |
| D · 完整候选与发行 | 恢复经批准的本机输入及工具，按主项目和 labs 各自锁文件构建 | 仍需实际场景、战斗、带材质预览、独立 QC 与发行许可检查 |

在项目根目录用主工程锁包运行。首批 GitHub 自动检查建议只运行 A，数据审批后再加 B。下面四行依次是安装、A、B 新增项和 C。

```powershell
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test tests/town-kit.test.mjs tests/town-water.test.mjs tests/sortie.test.mjs tests/career-volume.test.cjs
node --test tests/growth.test.cjs tests/miniatures.test.cjs tests/career-plates.test.cjs tests/world_gardens.test.cjs
node --test tests/travel.test.cjs tests/world_water.test.cjs
```

全新机器的 labs 还需按 [labs 恢复说明](../labs/README.md) 单独安装锁定的 Three.js 等依赖。主工程的 `npm run check` 依赖本机独立裁判，保留原标准。不能把纯代码测试通过当成完整游戏可发行。

## 6　日常维护

- **主线与分支。** main 保持可运行核心回归。较大改动用短分支，如 `feat/kiyosu-dispatch`、`art/machiya-roof`、`fix/gate-sight`。一个 agent 一个明确任务。并行时用独立工作树，共用只读资源，分别生成候选。原型继续放 labs，保留各自锁文件。
- **提交与回退。** 每次提交只做一项可验证的改变。引擎包、锁文件、接入代码和回归用例一起更新。资源改变时附内容锁版本、来源和依赖变化。回退通过成组撤销相应提交并取回旧内容版本，不覆盖其他工作。
- **评审与文档。** 变更说明写清玩法影响、测试结果、是否需要本机资源、包体变化与回退方式。图像和视频评审留本机，仓内保留相对索引及文字结论。受限资料不贴到 GitHub 的 issue、PR 或日志中。跨引擎项继续登记在 [PROGRESS.md](PROGRESS.md)。
- **里程碑。** 以 `v0.x.y` 标识通过对应验收的游戏版本，记录源提交、Astra 与 Three 版本、内容清单和候选校验值。源码同步、GitHub 发行附件和游戏正式发布是三个独立动作。仅通过原有门禁的 release 才面向玩家。
