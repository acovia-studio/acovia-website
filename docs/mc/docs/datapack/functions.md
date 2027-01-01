# 内置函数

函数位于 `data/acovia/function/`，按调用来源与生命周期分层。加载入口只有 `load`；其余函数分别服务于周期任务、事件钩子、职业、控制面板、商店与发放。本页说明各函数的输入上下文、副作用与调用约束。

## 分层

| 目录或文件 | 角色 | 调用方 | 接口性质 |
| --- | --- | --- | --- |
| `load.mcfunction` | 加载入口 | `#minecraft:load` | 外部 |
| `cycle/` | 周期任务 | 自调度 | 内部 |
| `hook/` | 玩家与边界钩子 | 周期任务、进度奖励 | 内部 |
| `hook/advancement/` | 进度奖励函数 | `advancement/rewards` | 内部 |
| `hook/enchantment/` | 附魔效果 | 附魔 `run_function` | 内部 |
| `job/` | 职业队伍与选择 | `load`、`poi_command/` | 内部 |
| `poi_command/` | `command_poi` 命令分发 | tick 监听进度 | 内部 |
| `item/` | 控制面板维护与发放 | `load`、管理员 | 外部 |
| `get/` | 发放物品与坐骑 | 命令方块、管理员 | 外部 |
| `set/` | 商店交易写入 | 命令方块、管理员 | 外部 |
| `transfer/` | 跨服传送 | `poi_command/` | 内部 |
| `iterator/` | 批量区域操作 | 未启用（文件以 `.mcfunction.disable` 停用） | 未启用 |

`hook/`、`job/`、`poi_command/` 与 `item/arm_control_panel` 是内部实现，修改时必须在同一提交中同步引用它们的进度、对话框或函数。`load`、`get/*`、`set/*` 与 `item/give_control_panel` 是对外接口，可被命令方块、插件或管理员调用，其名称与执行上下文应保持稳定。

## 加载入口

`acovia:load` 在世界加载与 `/reload` 时执行，内容固定为：

```mcfunction
scoreboard objectives add command_poi trigger
scoreboard players enable @a command_poi

function acovia:cycle/20t
function acovia:cycle/reset_triggers

execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 12288

function acovia:job/setup

# Recover any panels left unarmed by a restart or reload.
function acovia:item/arm_control_panel
```

规则如下：

1. `load` 创建 `command_poi` 触发器目标并启用；目标已存在时 `scoreboard objectives add` 静默失败，不影响后续命令。
2. 两个 `cycle/` 函数在加载时各执行一次，并在函数内部清除旧调度后重新排期。
3. 主世界边界在每次加载时重设为边长 12288 格，中心为 `(0, 0)`。离开允许区后的行为由 `advancement/tick_listener/beyond_border` 处理，不是传送，见[多维度](/mc/docs/datapack/dimensions#边界与保护)。
4. `job/setup` 创建职业队伍并设置聊天前缀。已存在的队伍与成员不受影响。
5. `item/arm_control_panel` 把背包、主手与副手中残留的 `acovia:control_panel_temp` 恢复为 armed 物品，覆盖重启或重载中断的重新武装。
6. `load` 不重置职业成员、进度或成员身份。

## 周期任务

每个周期函数必须先清除自身调度，再重新排期：

```mcfunction
schedule clear acovia:cycle/<name>
schedule function acovia:cycle/<name> <interval>
```

该规则使 `/reload` 与重复执行 `load` 不会产生重复任务。

| 函数 | 间隔（tick） | 行为 |
| --- | --- | --- |
| `acovia:cycle/20t` | 20 | 对无 `welcome_to_acovia` 的玩家执行 `hook/apply_visitor_mode` |
| `acovia:cycle/reset_triggers` | 1200 | 撤回物品钩子与 tick 监听进度，作为钩子中途失败时的兜底 |

`reset_triggers` 撤回以下进度：

```text
item_hook/use_eroven        item_hook/use_invitation
item_hook/use_rewind_scroll item_hook/use_control_panel
tick_listener/beyond_border tick_listener/trigger_command_poi
```

它不撤回 `welcome_to_acovia`，也不撤回 `item_hook/rearm_control_panel`。前者表示成员身份，必须保留；后者需要在每次背包变化时触发，由钩子自身撤回。

## 玩家与边界钩子

| 函数 | 调用方 | 行为 |
| --- | --- | --- |
| `acovia:hook/apply_visitor_mode` | `cycle/20t` | 设为冒险模式，并在 actionbar 显示未加入白名单的提示 |
| `acovia:hook/new_player_gift` | `welcome_to_acovia` 的奖励 | 复位分数、启用 trigger、解锁面板配方、切换生存模式并发放新手礼包 |

`apply_visitor_mode` 的提示文本为 `You are not on the server whitelist and are playing as a visitor.`（你不在服务器白名单中，正以访客身份游玩）。该函数由周期任务每 20 tick 重复执行，因此未加入的玩家即使手动切换游戏模式，也会在下一次检查时被切回冒险模式。

`new_player_gift` 的内容：

```mcfunction
function acovia:poi_command/reserved_state
scoreboard players enable @s command_poi
recipe give @s acovia:control_panel
gamemode survival @s
loot give @s loot acovia:item/starter_kit
```

礼包的槽位与内容见[物品与配方](/mc/docs/datapack/items#新手礼包)。该函数是 `welcome_to_acovia` 的奖励函数，每次授予进度时执行一次；正常流程中该进度只授予一次。

## 进度钩子

| 函数 | 触发进度 | 行为 |
| --- | --- | --- |
| `acovia:hook/advancement/respawn` | `item_hook/use_eroven`（`used_totem`） | 撤回进度、全服公告、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/to_spawnpoint` | `item_hook/use_rewind_scroll`（`consume_item`） | 撤回进度、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/join_acovia` | `item_hook/use_invitation`（`consume_item`） | 撤回进度、授予 `welcome_to_acovia`、将 `command_poi` 设为 1 |
| `acovia:hook/advancement/use_control_panel` | `item_hook/use_control_panel`（`consume_item`） | 撤回进度，打开 `acovia:menu` 对话框 |
| `acovia:hook/advancement/rearm_control_panel` | `item_hook/rearm_control_panel`（`inventory_changed`） | 撤回进度，用 `item_modifier` 把 temp 面板恢复为 armed |
| `acovia:hook/advancement/border_tip` | `tick_listener/beyond_border`（`location`） | 撤回进度、显示 actionbar |
| `acovia:hook/advancement/trigger_command_poi` | `tick_listener/trigger_command_poi`（`tick`） | 撤回进度、重新启用 trigger，按分数分发到 `poi_command/*` |

`respawn` 的全服公告格式为 `<玩家> was pulled back from the brink of death by the rebirth flower`（重生之花把你从死亡边缘拉了回来）。Eroven 与 Rewind Scroll 均以 `execute in minecraft:overworld run spreadplayers 172.5 66.5 1 1 false @s` 在主世界选择落点；死亡保护与消耗动画由配方组件定义，函数只负责传送与表现。

`join_acovia` 不直接发放礼包：礼包由 `welcome_to_acovia` 的奖励函数 `hook/new_player_gift` 发放，因此重复使用邀请函不会重复发放。

`border_tip` 显示 `You have exceeded the data-protected region!`（你已超出受保护区域！）。该进度被撤回后，`location` 每 20 tick 会再次触发，形成持续的边界提示；越界不造成伤害。

`trigger_command_poi` 的分发改见[职业与菜单](/mc/docs/datapack/jobs#command-poi-协议)；控制面板的重新武装流程见[控制面板](/mc/docs/datapack/control-panel)。

## 附魔钩子

| 函数 | 调用方 | 行为 |
| --- | --- | --- |
| `acovia:hook/enchantment/clear_self` | Explode、Lightning 的 `hit_block` 效果 | `kill @s` 移除触发效果的箭，避免箭再次落地时重复触发 |

## 职业函数

| 函数 | 行为 |
| --- | --- |
| `acovia:job/setup` | 创建 9 个职业队伍并设置前缀 |
| `acovia:job/set/<name>` | 加入对应队伍，发送选择提示与音效 |
| `acovia:job/leave` | 依次检查 9 个队伍，离开命中的第一个 |

队伍、编码与选择流程见[职业与菜单](/mc/docs/datapack/jobs)。

## 控制面板函数

| 函数 | 行为 |
| --- | --- |
| `acovia:item/arm_control_panel` | 对 `container.*` 与 `weapon.*` 执行 `acovia:rearm_control_panel` |
| `acovia:item/give_control_panel` | 通过 `loot_table/item/control_panel` 发放一个 armed 面板 |

物品组件、使用与重新武装流程见[控制面板](/mc/docs/datapack/control-panel)。

## command_poi 分发

| 函数 | 分数 | 行为 |
| --- | --- | --- |
| `poi_command/initialize_player` | 0 | 复位分数、启用 trigger、解锁配方、按成员身份设置游戏模式 |
| `poi_command/reserved_state` | — | 成员设为 1，访客设为 2 |
| `poi_command/select_<name>` | 64–72 | 复位分数、加入职业、显示确认对话框 |
| `poi_command/leave_job` | 73 | 复位分数、离开职业、发送提示与音效 |
| `poi_command/switch_to_acovia` | 96 | 复位分数、显示当前服务器提示（不传送） |
| `poi_command/switch_to_kasomi` | 97 | 复位分数、调用 `transfer/kasomi` |
| `poi_command/switch_to_create` | 98 | 复位分数、调用 `transfer/create` |
| `poi_command/switch_to_login` | 99 | 复位分数、调用 `transfer/login` |

编码与监听机制见[职业与菜单](/mc/docs/datapack/jobs#command-poi-协议)。

## 商店写入

以下函数修改 5 格内最近的村民，必须在目标村民附近执行：

| 函数 | 行为 |
| --- | --- |
| `acovia:set/log_store` | 写入 9 条原木交易，1 绿宝石换 4 个，上限 256 |
| `acovia:set/stone_store` | 写入 13 条石材交易，1 绿宝石换 16 个 |
| `acovia:set/magic_book_store` | 写入纸张、原版附魔书与自定义附魔书交易 |

`log_store` 与 `stone_store` 将村民等级设为 5；`magic_book_store` 不修改等级。三个函数都只合并 `Invulnerable` 与 `Offers`（`log_store`、`stone_store` 另设 `VillagerData`），不生成村民。

### 附魔商店交易

| 支付 | 获得 | 单次交付 | 上限 |
| --- | --- | --- | --- |
| 纸 ×16 | 绿宝石 ×1 | 1 | 256 |
| 绿宝石 ×12 | 耐久 III 附魔书 | 1 | 256 |
| 绿宝石 ×16 | 经验修补附魔书 | 1 | 256 |
| 绿宝石 ×4 + 钻石 ×1 | Lightning 附魔书 | 1 | 256 |
| 绿宝石 ×4 + 钻石 ×1 | Makeway 附魔书 | 1 | 256 |
| 绿宝石 ×4 + 钻石 ×1 | Explode 附魔书 | 1 | 256 |

自定义附魔书不再要求魔导书作为底物，交易直接产出附魔书。

## 发放函数

| 函数 | 执行者 | 行为 |
| --- | --- | --- |
| `acovia:get/fly_tool` | 玩家 | 在当前位置生成微型飞行坐骑 |
| `acovia:get/invitation` | 玩家 | 发放 1 张 Invitation |

`fly_tool` 生成 `minecraft:happy_ghast`，属性为 `minecraft:scale: 0.2` 与 `minecraft:flying_speed: 0.055`，并带有 `Invulnerable`、`NoAI`、`Silent` 与 `Tags: [Acovia]`。

## 跨服传送

| 函数 | 目标 |
| --- | --- |
| `acovia:transfer/login` | `transfer calc.acovia.net 10500` |
| `acovia:transfer/kasomi` | `transfer calc.acovia.net 30500` |
| `acovia:transfer/create` | `transfer calc.acovia.net 40500` |

三个函数都只执行 `/transfer`，不附加提示。调用前由 `poi_command` 复位分数，避免传送失败后残留未定义值。

## 迭代器（未启用）

`iterator/` 中的 `start`、`step`、`apply`、`stop` 以 `.mcfunction.disable` 后缀停用，文件内仍是完整命令；它们不会被打包加载，也没有接入任何触发入口。该目录用于按网格批量处理区域。

如需启用，必须把四个文件改回 `.mcfunction`，并先在测试存档中验证 forceload 配额、单次范围与 `max_block_modifications`。

::: warning
迭代器仅可在测试环境中使用，不得在生产环境运行。启用前必须重新验证分块体量、forceload 配额与 `max_block_modifications`；单次处理的范围不得使服务端单 tick 超时。
:::

## 调用约定

1. 外部入口必须保持稳定：`acovia:load`、`acovia:get/*`、`acovia:set/*`、`acovia:item/give_control_panel`。其余目录为内部实现，重命名时必须在同一提交中更新进度、对话框、附魔与文档。
2. 需要玩家上下文的函数通过 `execute as <玩家> run function ...` 调用；`set/*` 需要执行位置靠近目标村民。
3. 数据包只使用一个持久计分板目标 `command_poi`，类型为 `trigger`，用于对话框与命令分发。玩家身份仍由进度表示。
4. 调试时可用 `/schedule list` 检查周期任务，用 `/function acovia:<path>` 直接执行入口函数。
5. 新增周期任务必须遵循“先清除、再排期”的顺序，否则 `/reload` 后会出现重复执行。
