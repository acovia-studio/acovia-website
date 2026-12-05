# 数据包总览

`acovia-core` 是 Acovia 服务器使用的数据包，源码位于 `git@github.com:acovia-studio/acovia-core.git`，命名空间为 `acovia`。本页规定数据包的分层结构、加载顺序、调度模型、准入模型与边界模型；各层的具体定义由后续章节规定。

## 分层

数据包由定义层、触发层、行为层与接入层组成。各层职责固定，依赖方向为触发层引用定义层、行为层由触发层调用；行为层可以读取定义层写入的组件，但不得改写配方或附魔。

| 层 | 位置 | 职责 | 约束 |
| --- | --- | --- | --- |
| 定义层 | `recipe/`、`enchantment/`、`dimension/`、`dimension_type/`、`worldgen/` | 声明配方、附魔、维度与地形 | 只声明数据，不含执行逻辑 |
| 触发层 | `advancement/`、`predicate/`、`data/minecraft/tags/` | 监听事件、判定条件、注册加载入口与诅咒标签 | 只引用定义层与行为层 |
| 行为层 | `function/cycle/`、`function/hook/` | 执行事件后果、周期任务、准入与边界伤害 | 由触发层或加载入口调用 |
| 接入层 | `function/set/`、`function/get/` | 写入交易、发放物品与坐骑 | 可被命令方块或管理员直接调用 |

同一份数据只在一个层中维护。定义层声明的标识符由触发层与行为层引用；行为层不得另建同名定义，也不得改写定义层的数据。

## 目录结构

```text
acovia-core/
  pack.mcmeta
  fmt.py
  data/
    acovia/
      advancement/
        item_hook/         物品使用触发器
        tick_listener/     位置与首次加入触发器
        welcome_to_acovia.json  成员身份
      dimension/           维度定义
      dimension_type/      维度规则
      enchantment/         数据驱动附魔
      function/
        load.mcfunction    加载入口
        cycle/             周期任务
        hook/
          advancement/     进度奖励函数
          enchantment/     附魔行为
          apply_visitor_mode.mcfunction
          border_damage.mcfunction
          new_player_gift.mcfunction
        set/               商店交易注入
        get/               发放物品与坐骑
      predicate/           条件判据
      recipe/              合成配方
      worldgen/            群系、地物与放置规则
    minecraft/
      tags/
        function/load.json      load 函数入口
        enchantment/curse.json  诅咒附魔标签
```

`worldgen/feature/` 是历史遗留的重复定义，当前不生效。实际生效的是 `configured_feature/` 与 `placed_feature/`，见[世界生成](/develop/datapack/worldgen)。

## 加载与调度

`data/minecraft/tags/function/load.json` 将 `acovia:load` 注册为加载函数。世界加载与 `/reload` 时按以下顺序执行：

```mcfunction
function acovia:cycle/enforce_whitelist
function acovia:cycle/reset_triggers

execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 12288
```

`load` 不创建计分板，也不维护计时状态。两个 `cycle/` 函数在加载时各执行一次；每个函数在开头清除自身调度并重新排期，因此重复执行 `load` 不会留下重复任务。

| 函数 | 间隔 | 职责 |
| --- | --- | --- |
| `acovia:cycle/enforce_whitelist` | 20 tick | 维持访客与成员的生存模式状态 |
| `acovia:cycle/reset_triggers` | 1200 tick | 兜底撤回物品触发器与越界监听器 |

调度细节与各函数的行为见[内置函数](/develop/datapack/functions)。

## 准入模型

玩家的成员身份由进度 `acovia:welcome_to_acovia` 表示，不使用计分板。状态转移如下：

```text
进入服务器
  ├─ tick_listener/first_join（首次 tick）
  │    └─ hook/advancement/init_player
  │         ▸ 冒险模式
  └─ 无 welcome_to_acovia
       └─ cycle/enforce_whitelist（每 20 tick）
            └─ hook/apply_visitor_mode
                 ▸ 冒险模式 + actionbar 提示

使用 Invitation
  └─ item_hook/use_invitation（consume_item）
       └─ hook/advancement/join_acovia
            └─ 授予 welcome_to_acovia
                 └─ 奖励 hook/new_player_gift
                      ▸ 生存模式 + Acovia Starter Kit
```

规则如下：

1. 未持有 `welcome_to_acovia` 的玩家必须处于冒险模式，并由 actionbar 持续提示其未加入。
2. `welcome_to_acovia` 只能由 `hook/advancement/join_acovia` 或管理命令授予，正常运行时不撤回。
3. 持有 `welcome_to_acovia` 且处于冒险模式的玩家，由 `enforce_whitelist` 切回生存模式；其他游戏模式不作改动。
4. 状态切换的最坏延迟为 20 tick，即一次 `enforce_whitelist` 的间隔。
5. 邀请函由 `acovia:get/invitation` 发放，物品定义见[物品与配方](/develop/datapack/items)。

::: note
准入是数据包内的软限制，只影响游戏模式与提示。服务端 `whitelist.json`、正版验证与权限组由服务端管理，必须与数据包分别维护。
:::

## 边界模型

`load` 将主世界世界边界重设为边长 12288 格，中心为 `(0, 0)`，范围为 -6144 至 6144。可安全活动的区域由 `predicate/is_beyond_border` 定义，当前只有两块：

1. 中心保护区：x 与 z 均落在 `[-512, 512]`。
2. 东部矩形保护区：x 落在 `[4096, 6144]`，z 落在 `[-1024, 1024]`。

玩家位于 `minecraft:overworld` 且不落在上述任一区域时，`tick_listener/beyond_border` 触发 `hook/advancement/border_tip`：显示 actionbar 提示，并由 `hook/border_damage` 造成 2 点魔法伤害。该触发器在奖励函数中撤回，位置条件再次满足时会重新触发。

数据包不提供越界传送。`acovia:resola` 只定义了维度，进入方式由服务端入口或管理员命令负责，见[多维度](/develop/datapack/dimensions)。

## 标识符与版本

- 标识符使用小写字母、数字、下划线、点与连字符；函数与标签路径以 `/` 分隔。数据包内容统一使用 `acovia` 命名空间。
- 与原版机制衔接的标签位于 `data/minecraft/tags/` 下。
- 函数按生命周期分组为 `load`、`cycle/`、`hook/`（含 `advancement/` 与 `enchantment/`）、`set/`、`get/`；`player/`、`item/`、`enchantment/`、`entity/` 与 `base/` 目录已移除。
- `pack.mcmeta` 的 `pack_format` 为 121，`min_format` 为 0，`max_format` 为 `[121, 0]`，`supported_formats` 覆盖 0 至 121。数据包面向 Minecraft 26.x。
- JSON 由仓库根目录的 `fmt.py` 统一格式化。手写 JSON 应保持该脚本的缩进与键顺序，避免无关差异。
- 数据包版本与服务器版本对应，发布标签形如 `v26.3-1`。

## 职责边界

| 范围 | 内容 |
| --- | --- |
| 数据包负责 | 维度与地形生成、配方与附魔定义、事件触发、游戏内准入、商店交易、物品与附魔行为、越界提示与伤害 |
| 数据包不负责 | 服务端端口与视距、正版验证、`whitelist.json`、权限组、资源维度入口与越界传送、备份与存档迁移、客户端模组与资源包 |

故障定位应先分层：定义与行为问题使用 `/datapack`、`/function`、`/reload` 与服务端日志；连接与权限问题检查 `server.properties`、Paper 配置与控制台。

## 变更规则

1. 修改标识符、默认值、价格或数量时，必须同时更新所有引用它的进度、判据、附魔、函数与文档。
2. 新增或重命名的维度、函数、附魔与配方，必须同步到开发文档与更新日志。
3. 发布前必须在测试存档中验证准入、物品、附魔、商店、边界与维度；发布流程见[发布与版本](/develop/guide/release)。
4. 涉及存档的操作必须先按[备份](/develop/maintain-save/backup)保留副本。
