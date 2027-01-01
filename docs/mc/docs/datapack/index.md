# 数据包总览

`acovia-core` 是 Acovia 服务器使用的数据包，命名空间为 `acovia`。本文档以 `acovia-core@5556b55` 为基线（2027-01-01 核对），具体数值以该提交的源码为准。本页说明数据包的分层结构、加载顺序、调度模型、准入模型与命令触发协议；各层的具体定义见后续章节。

## 分层

数据包由定义层、触发层、行为层与接入层组成。依赖方向为触发层引用定义层、行为层由触发层调用；行为层可以读取定义层写入的组件，但不得改写配方、附魔或维度定义。

| 层 | 位置 | 职责 | 约束 |
| --- | --- | --- | --- |
| 定义层 | `recipe/`、`enchantment/`、`dimension/`、`dimension_type/`、`worldgen/`、`dialog/`、`loot_table/`、`item_modifier/` | 声明配方、附魔、维度、地形、对话框与物品组件 | 只声明数据，不含执行逻辑 |
| 触发层 | `advancement/`、`predicate/`、`data/minecraft/tags/` | 监听事件、判定条件、注册加载入口与诅咒标签 | 只引用定义层与行为层 |
| 行为层 | `function/hook/`、`function/cycle/`、`function/job/`、`function/poi_command/`、`function/transfer/` | 执行事件后果、周期任务、职业与命令分发 | 由触发层或加载入口调用 |
| 接入层 | `function/load`、`function/get/`、`function/set/`、`function/item/give_control_panel` | 加载、发放物品与坐骑、写入商店交易 | 可被命令方块、插件或管理员直接调用 |

同一份数据只在一个层中维护。定义层声明的标识符由触发层与行为层引用；行为层不得另建同名定义，也不得改写定义层的数据。

## 目录结构

```text
acovia-core/
  pack.mcmeta
  fmt.py
  data/
    acovia/
      advancement/
        item_hook/            物品与背包事件钩子
        tick_listener/        位置与分数 tick 监听
        welcome_to_acovia.json
      dialog/                 菜单、职业选择、服务器选择
      dimension/              维度定义
      dimension_type/         维度规则
      enchantment/            数据驱动附魔
      function/
        load.mcfunction        加载入口
        cycle/                 周期任务
        hook/                  玩家、边界与事件钩子
          advancement/         进度奖励函数
          enchantment/         附魔效果
        item/                  控制面板维护与发放
        job/                   职业队伍
          set/                 各职业的选择函数
        poi_command/           command_poi 命令分发
        get/                   发放物品与坐骑
        set/                   商店交易写入
        transfer/              跨服传送
        iterator/              批量区域操作（文件以 .disable 停用，仅测试环境）
      item_modifier/           面板重新武装
      loot_table/item/         面板与新手礼包
      predicate/               条件判据
      recipe/                  合成配方
      worldgen/                群系、地物与放置规则
    minecraft/
      tags/
        function/load.json      load 函数入口
        enchantment/curse.json  诅咒附魔标签
```

`worldgen/feature/` 是历史遗留的重复定义，不参与加载。实际生效的是 `configured_feature/` 与 `placed_feature/`；清理前先确认没有脚本引用，见[世界生成](/mc/docs/datapack/worldgen)。

## 加载与调度

`data/minecraft/tags/function/load.json` 将 `acovia:load` 注册为加载函数。世界加载与 `/reload` 时执行：

```mcfunction
scoreboard objectives add command_poi trigger
scoreboard players enable @a command_poi

function acovia:cycle/20t
function acovia:cycle/reset_triggers

execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 12288

function acovia:job/setup

function acovia:item/arm_control_panel
```

规则如下：

1. `load` 创建唯一持久计分板目标 `command_poi`（`trigger` 类型）并启用。
2. 两个 `cycle/` 函数在加载时各执行一次；每个函数在开头清除自身调度并重新排期，因此重复执行 `load` 不会留下重复任务。
3. 主世界边界在每次加载时重设为边长 12288 格，中心为 `(0, 0)`。离开允许区不会传送，而是显示越界提示，见[多维度](/mc/docs/datapack/dimensions#边界与保护)。
4. `job/setup` 创建职业队伍与聊天前缀。
5. `item/arm_control_panel` 恢复重启或重载时残留的 temp 面板。

| 函数 | 间隔 | 职责 |
| --- | --- | --- |
| `acovia:cycle/20t` | 20 tick | 将无 `welcome_to_acovia` 的玩家维持在访客模式 |
| `acovia:cycle/reset_triggers` | 1200 tick | 兜底撤回物品钩子与 tick 监听进度 |

调度细节与各函数的行为见[内置函数](/mc/docs/datapack/functions)。

## 准入模型

玩家的成员身份由进度 `acovia:welcome_to_acovia` 表示，不使用计分板记录成员身份。状态转移如下：

```text
进入服务器
  └─ 无 welcome_to_acovia
       └─ cycle/20t（每 20 tick）
            └─ hook/apply_visitor_mode
                 ▸ 冒险模式 + actionbar 提示

使用 Invitation
  └─ item_hook/use_invitation（consume_item）
       └─ hook/advancement/join_acovia
            ├─ 授予 welcome_to_acovia
            └─ command_poi = 1
                 └─ reward: hook/new_player_gift
                      ▸ 生存模式 + 解锁面板配方 + Acovia Starter Kit
```

规则如下：

1. 未持有 `welcome_to_acovia` 的玩家会被维持在冒险模式，并由 actionbar 持续提示其未加入。
2. `welcome_to_acovia` 只能由 `hook/advancement/join_acovia` 或管理命令授予，正常运行时不撤回。
3. 邀请函由 `acovia:get/invitation` 发放，物品定义见[物品与配方](/mc/docs/datapack/items)。
4. 访客模式的复查间隔为 20 tick；正式加入由邀请函奖励函数立即切换生存模式，不受该间隔影响。

::: note
准入是数据包内的软限制，只影响游戏模式与提示。服务端 `whitelist.json`、正版验证与权限组由服务端管理，必须与数据包分别维护。
:::

## 命令触发协议

`command_poi` 是需要执行命令的对话框按钮与数据包之间的唯一通道。Jobs、Switch Server 等导航按钮使用 `show_dialog`，不经过它；需要执行命令的按钮执行 `trigger command_poi set <code>`，tick 监听进度在分数不在 1–2 之间时触发分发：

| 分数 | 含义 |
| --- | --- |
| 0 | 显式初始化 |
| 1 | 成员空闲（保留值） |
| 2 | 访客空闲（保留值） |
| 64–72 | 选择职业 |
| 73 | 离开职业 |
| 96 | 当前服务器（显示提示，不传送） |
| 97 | 切换到 Kasomi |
| 98 | 切换到 Create |
| 99 | 切换到登录服 |

进入具体处理函数后，先由 `poi_command/reserved_state` 把分数复位为 1 或 2；未匹配任何编码时，分发末尾也会复位，避免监听器重复触发。完整编码与流程见[职业与菜单](/mc/docs/datapack/jobs#command-poi-协议)。

## 标识符与版本

- 标识符使用小写字母、数字、下划线、点与连字符；函数与标签路径以 `/` 分隔。数据包内容统一使用 `acovia` 命名空间。
- 与原版机制衔接的标签位于 `data/minecraft/tags/` 下。
- 函数按生命周期分组为 `load`、`cycle/`、`hook/`、`job/`、`poi_command/`、`item/`、`get/`、`set/`、`transfer/`、`iterator/`。
- `pack.mcmeta` 的 `pack_format` 为 129，`min_format` 为 0，`max_format` 为 `[129, 0]`，`supported_formats` 覆盖 0 至 129。数据包面向 Minecraft 26.4。
- JSON 由仓库根目录的 `fmt.py` 统一格式化。手写 JSON 应保持该脚本的缩进与键顺序，避免无关差异。
- 数据包版本与服务器版本对应，发布标签形如 `v26.4-1`。

## 职责边界

| 范围 | 内容 |
| --- | --- |
| 数据包负责 | 维度与地形生成、配方与附魔定义、事件触发、游戏内准入、职业、菜单与跨服传送入口、商店交易、物品与附魔行为 |
| 数据包不负责 | 服务端端口与视距、正版验证、`whitelist.json`、权限组、备份与存档迁移、客户端模组与资源包 |

故障定位应先分层：定义与行为问题使用 `/datapack`、`/function`、`/reload`、`/dialog` 与服务端日志；连接与权限问题检查 `server.properties`、服务端核心配置与控制台。

## 变更规则

1. 修改标识符、默认值、价格或数量时，必须同时更新所有引用它的进度、判据、附魔、函数、对话框与文档。
2. 新增或重命名的维度、函数、附魔、配方与职业编码，必须同步到开发文档与更新日志。
3. 发布前必须在测试存档中验证准入、物品、附魔、商店、职业、控制面板、边界与维度；发布流程见[发布与版本](/mc/docs/guide/release)。
4. 涉及存档的操作必须先按[备份](/mc/docs/maintain-save/backup)保留副本。
