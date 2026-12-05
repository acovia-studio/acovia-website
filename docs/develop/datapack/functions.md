# 内置函数

函数位于 `data/acovia/function/`，按调用来源与生命周期分层。加载入口只有 `load`；其余函数分别服务于周期任务、进度奖励、`command_poi` 分发、职业、传送、对话、附魔、商店与发放。本页规定各函数的输入上下文、副作用与调用约束。

## 分层

| 目录或文件 | 角色 | 调用方 | 接口性质 |
| --- | --- | --- | --- |
| `load.mcfunction` | 加载入口 | `#minecraft:load` | 外部 |
| `cycle/` | 周期任务 | 自调度 | 内部 |
| `hook/advancement/` | 进度奖励函数 | 进度 `rewards.function` | 内部 |
| `hook/enchantment/` | 附魔行为 | 附魔 `run_function`、成书点击 | 内部 |
| `hook/` | 玩家状态、边界伤害与礼包 | 周期任务、进度奖励 | 内部 |
| `poi_command/` | `command_poi` 分发表 | `hook/advancement/trigger_command_poi` | 内部 |
| `job/` | 职业队伍与选择 | `poi_command/` | 内部 |
| `transfer/` | 服务器传送 | `poi_command/` | 内部 |
| `item/` | 控制面板发放 | 管理员、测试 | 外部 |
| `set/` | 商店交易注入 | 命令方块、管理员 | 外部 |
| `get/` | 发放物品与坐骑 | 命令方块、管理员 | 外部 |

`cycle/`、`hook/`、`poi_command/`、`job/` 与 `transfer/` 是数据包内部实现。修改这些函数时，必须在同一提交中同步引用它们的进度、判据、对话或附魔 JSON。`load`、`item/give_control_panel`、`set/` 与 `get/` 是对外接口，可被命令方块或插件调用，其名称与执行上下文应保持稳定。

## 加载入口

`acovia:load` 在世界加载与 `/reload` 时执行，内容固定为：

```mcfunction
scoreboard objectives add command_poi trigger
scoreboard objectives remove acovia_restore
scoreboard players enable @a command_poi

function acovia:cycle/enforce_whitelist
function acovia:cycle/reset_triggers

execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 8182

function acovia:job/setup
```

规则如下：

1. `load` 创建唯一的 `command_poi` 触发计分板，并移除旧版本遗留的 `acovia_restore`。
2. 两个 `cycle/` 函数在加载时各执行一次，并在函数内部排期。
3. 主世界世界边界在每次加载时重设为边长 8182 格，中心为 `(0, 0)`，范围为 -4091 至 4091。
4. 其他维度不设置世界边界。
5. `job/setup` 创建九个职业队伍与聊天前缀；重复执行会覆盖同名队伍的前缀，不会产生重复队伍。
6. 越界保护不通过 `load` 或 `cycle/` 执行，而由 `tick_listener/beyond_border` 与 `hook/advancement/border_tip` 完成。

## command_poi 调度

`command_poi` 是 `trigger` 计分板，也是数据包唯一的玩家动作队列。唯一的 tick 进度为：

```text
acovia:tick_listener/trigger_command_poi
```

条件为 `command_poi` 不在 `1..2`。满足条件时，奖励函数 `acovia:hook/advancement/trigger_command_poi` 执行：

```mcfunction
advancement revoke @s only acovia:tick_listener/trigger_command_poi
scoreboard players add @s command_poi 0
scoreboard players enable @s command_poi

execute if score @s command_poi matches 0 run return run function acovia:poi_command/initialize_player
execute if score @s command_poi matches -1 run return run function acovia:poi_command/migrate_legacy

execute if score @s command_poi matches 32 run return run function acovia:poi_command/restore_mainhand
execute if score @s command_poi matches 33 run return run function acovia:poi_command/restore_offhand
execute if score @s command_poi matches 34 run return run function acovia:poi_command/restore_inventory

execute if score @s command_poi matches 64 run return run function acovia:poi_command/select_warrior
execute if score @s command_poi matches 65 run return run function acovia:poi_command/select_miner
execute if score @s command_poi matches 66 run return run function acovia:poi_command/select_farmer
execute if score @s command_poi matches 67 run return run function acovia:poi_command/select_fisher
execute if score @s command_poi matches 68 run return run function acovia:poi_command/select_builder
execute if score @s command_poi matches 69 run return run function acovia:poi_command/select_redstone_engineer
execute if score @s command_poi matches 70 run return run function acovia:poi_command/select_explorer
execute if score @s command_poi matches 71 run return run function acovia:poi_command/select_trader
execute if score @s command_poi matches 72 run return run function acovia:poi_command/select_alchemist
execute if score @s command_poi matches 73 run return run function acovia:poi_command/leave_job

execute if score @s command_poi matches 96 run return run function acovia:poi_command/switch_to_acovia
execute if score @s command_poi matches 97 run return run function acovia:poi_command/switch_to_login

function acovia:poi_command/reserved_state
```

| 分值 | 处理 | 说明 |
| ---: | --- | --- |
| `0` | `initialize_player` | 首次初始化、解锁配方、设置 `1` 或 `2` |
| `-1` | `migrate_legacy` | 旧分数迁移 |
| `1` | 稳态 | 已加入 |
| `2` | 稳态 | 访客 |
| `32` | `restore_mainhand` | 控制面板主手恢复 |
| `33` | `restore_offhand` | 控制面板副手恢复 |
| `34` | `restore_inventory` | 控制面板背包回退 |
| `64..72` | `select_*` | 九个职业 |
| `73` | `leave_job` | 退出当前职业 |
| `96` | `switch_to_acovia` | 传送至 Acovia |
| `97` | `switch_to_login` | 传送至登录服 |

每个 `poi_command/` 处理器在开头调用 `reserved_state`，把 `command_poi` 设回 `1`，再执行动作。分发函数使用 `return`，因此不会继续执行后面的分支。未列出的分值由末尾的 `reserved_state` 兜底。

`command_poi` 是事件队列，不是通用状态存储。对话按钮通过 `trigger command_poi set <值>` 写入；函数内部通过 `scoreboard players set @s command_poi <值>` 直接写入。稳态只有 `1` 与 `2`。

## 周期任务

每个周期函数必须先清除自身调度，再重新排期：

```mcfunction
schedule clear acovia:cycle/<name>
schedule function acovia:cycle/<name> <interval>
```

该规则使 `/reload` 与重复执行 `load` 不会产生重复任务。

| 函数 | 间隔（tick） | 行为 |
| --- | --- | --- |
| `acovia:cycle/enforce_whitelist` | 20 | 按 `welcome_to_acovia` 在 `1`/`2` 之间同步；对访客执行冒险模式与 actionbar 提示；对已加入且处于冒险模式的玩家切回生存 |
| `acovia:cycle/reset_triggers` | 1200 | 撤回物品触发器、`tick_listener/beyond_border` 与 `tick_listener/trigger_command_poi`，作为兜底 |

`reset_triggers` 撤回的进度为：

```text
item_hook/use_eroven
item_hook/use_invitation
item_hook/use_rewind_scroll
item_hook/use_control_panel
tick_listener/beyond_border
tick_listener/trigger_command_poi
```

`reset_triggers` 不撤回 `welcome_to_acovia`；该进度表示成员身份，必须保留。

## 玩家生命周期

```text
进入服务器
  └─ command_poi 未设置
       └─ initialize_player（0）
            ▸ 冒险模式 + 解锁控制面板配方
            ▸ 有 welcome_to_acovia：生存模式 + command_poi=1
            ▸ 无 welcome_to_acovia：command_poi=2

无 welcome_to_acovia
  └─ cycle/enforce_whitelist（每 20 tick）
       ▸ command_poi=2 + 冒险模式 + actionbar 提示

使用 Invitation
  └─ item_hook/use_invitation
       └─ hook/advancement/join_acovia
            ▸ 授予 welcome_to_acovia
                 └─ hook/new_player_gift
                      ▸ 生存模式 + 控制面板配方 + Acovia Starter Kit
```

| 函数 | 执行者 | 前置条件 | 行为 |
| --- | --- | --- | --- |
| `acovia:poi_command/initialize_player` | 玩家 | `command_poi=0` | 冒险模式、启用触发、解锁控制面板配方；按成员身份设置生存模式与 `1`，或设置 `2` |
| `acovia:poi_command/migrate_legacy` | 玩家 | `command_poi=-1` | 回到 `1`；没有成员身份时改为 `2` |
| `acovia:poi_command/reserved_state` | 玩家 | 任意 | 将 `command_poi` 设为 `1` |
| `acovia:hook/apply_visitor_mode` | 玩家 | `command_poi=2` | 设为冒险模式，并在 actionbar 显示未加入白名单的提示 |
| `acovia:hook/advancement/join_acovia` | 玩家 | 使用 Invitation | 撤回 `item_hook/use_invitation`，授予 `welcome_to_acovia` |
| `acovia:hook/new_player_gift` | 玩家 | 获得 `welcome_to_acovia` | 设为生存模式，解锁控制面板配方，发放黄色潜影盒 `Acovia Starter Kit` |

`apply_visitor_mode` 的提示文本为 `You are not on the server whitelist and are playing as a visitor.`。该函数由周期任务每 20 tick 重复执行，因此未加入的玩家即使手动切换游戏模式，也会在下一次检查时被切回冒险模式。

`new_player_gift` 是 `welcome_to_acovia` 的奖励函数，在每次授予该进度时执行。正常流程中该进度只授予一次。礼包的槽位与内容见[物品与配方](/develop/datapack/items#新手礼包)。

::: note
准入是数据包内的软限制，只切换游戏模式并提示。服务端 `whitelist.json`、正版验证与权限组不在数据包控制范围内。
:::

## 控制面板

控制面板是 `minecraft:nether_star`，以 `custom_data` 键 `acovia:control_panel` 标识。配方为：

```text
" I "
"IDI"
" I "
```

`I` 为铁锭，`D` 为钻石（4 铁 + 1 钻石）。结果物品包含 `item_name`、`lore`、`rarity: rare`、`max_stack_size: 1`、`enchantment_glint_override`、`consumable`（0 秒、无动画）与 `custom_data`。完整定义见[物品与配方](/develop/datapack/items#control-panel)。

右键使用流程：

1. `item_hook/use_control_panel`（`minecraft:consume_item`）匹配 `acovia:control_panel`。
2. 奖励函数 `hook/advancement/use_control_panel` 撤回该进度，按 `predicate/has_control_panel_mainhand` 与 `has_control_panel_offhand` 分类：
   - 主手：`command_poi=32`
   - 副手（主手不匹配）：`command_poi=33`
   - 都不匹配：`command_poi=34`
3. 同一函数直接打开 `acovia:menu`。
4. 下一次 tick 分发调用 `poi_command/restore_mainhand`、`restore_offhand` 或 `restore_inventory`。
5. 恢复函数先执行 `reserved_state`（回到 `1`），再从 `acovia:item/control_panel` 战利品表恢复：
   - 主手：`loot replace entity @s weapon.mainhand loot acovia:item/control_panel`
   - 副手：`loot replace entity @s weapon.offhand loot acovia:item/control_panel`
   - 回退：`loot give @s loot acovia:item/control_panel`

`consumable` 的 `consume_seconds` 为 0，消耗在包处理阶段完成；分发在包处理之后执行，因此恢复发生在物品已被消耗之后。实现不使用 `acovia_restore`、tag 或宏函数，也不做每 tick 轮询。

## 职业

`job/setup` 在加载时创建九个队伍，并把队伍颜色设为 `reset`，只给前缀着色：

| `command_poi` | 职业 | 队伍 | 前缀 |
| ---: | --- | --- | --- |
| `64` | Warrior | `job_warrior` | `[Warrior]` |
| `65` | Miner | `job_miner` | `[Miner]` |
| `66` | Farmer | `job_farmer` | `[Farmer]` |
| `67` | Fisher | `job_fisher` | `[Fisher]` |
| `68` | Builder | `job_builder` | `[Builder]` |
| `69` | Redstone Engineer | `job_redstone` | `[Redstone]` |
| `70` | Explorer | `job_explorer` | `[Explorer]` |
| `71` | Trader | `job_trader` | `[Trader]` |
| `72` | Alchemist | `job_alchemist` | `[Alchemist]` |

`poi_command/select_*` 先执行 `reserved_state`，再调用 `job/set/<职业>`，最后打开 `acovia:job_selected`。`job/set/<职业>` 执行 `team join`、发送 `Job selected: ...` 提示并播放经验球音效。

`command_poi=73` 调用 `poi_command/leave_job`：执行 `job/leave`，发送 `You left your current job.`，显示 actionbar `Job left` 并播放音效。`job/leave` 只对当前职业队伍执行 `team leave`；没有队伍时不做任何事。

职业只是普通队伍，不使用独立职业计分板或 tag。`team join` 会自动离开上一个队伍。

## 服务器传送

| `command_poi` | 处理器 | 传送函数 | 目标 |
| ---: | --- | --- | --- |
| `96` | `switch_to_acovia` | `transfer/acovia` | `transfer calc.acovia.net 30500` |
| `97` | `switch_to_login` | `transfer/login` | `transfer calc.acovia.net 10500` |

两个处理器都先执行 `reserved_state`，再调用对应的 `transfer/` 函数。`transfer` 是原版命令，需要服务端 `server.properties` 中的 `function-permission-level=3`，且接收服务器必须启用 `accepts-transfers=true`。数据包不保存跨服状态。

## 对话

对话定义位于 `data/acovia/dialog/`，按钮宽度统一为 `120`，`pause` 为 `false`。

| 对话 | 类型 | 内容 |
| --- | --- | --- |
| `acovia:menu` | `multi_action` | 标题 `Control Panel`；**Jobs** 与 **Switch Server**；关闭按钮 |
| `acovia:job_select` | `multi_action` | 标题 `Select Job`；九个职业 + **Leave Current Job**；两列 |
| `acovia:job_selected` | `notice` | 标题 `Job Updated`；确认按钮 |
| `acovia:server_select` | `multi_action` | 标题 `Switch Server`；**Login Server** 与 **Kasomi** |

纯导航按钮使用 `show_dialog`，不经过 `command_poi`；需要执行动作的按钮使用 `run_command` 写入 `trigger command_poi set <值>`：

- `job_select`：职业按钮写 `64..72`，**Leave Current Job** 写 `73`。
- `server_select`：**Login Server** 写 `97`，**Kasomi** 写 `96`。
- `menu` 与 `job_select` 的返回按钮使用 `show_dialog` 打开上一级对话。

`server_select` 的 tooltip 不显示真实服务器地址；地址只保存在 `transfer/acovia` 与 `transfer/login` 中。

## 边界行为

| 函数 | 调用者 | 行为 |
| --- | --- | --- |
| `acovia:hook/advancement/border_tip` | `tick_listener/beyond_border` | 撤回 `beyond_border`，显示 actionbar 提示，并调用 `hook/border_damage` |
| `acovia:hook/border_damage` | `hook/advancement/border_tip` | 对执行者造成 2 点魔法伤害，并生成尘埃粒子 |

`border_tip` 的提示文本为 `You have exceeded the data-protected region!`，颜色为 `#ff8f00`。函数以玩家为执行者、以玩家位置为执行位置调用 `border_damage`。玩家离开保护区后若再次进入越界区域，`beyond_border` 会重新触发；`reset_triggers` 另行提供兜底复位。

数据包不提供越界传送。玩家必须自行返回保护区，或由服务端入口与管理员命令处理。保护区的坐标范围见[多维度](/develop/datapack/dimensions#边界与保护)。

## 物品行为

| 函数 | 触发进度 | 行为 |
| --- | --- | --- |
| `acovia:hook/advancement/respawn` | `item_hook/use_eroven`（`used_totem`） | 撤回进度、全服公告、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/to_spawnpoint` | `item_hook/use_rewind_scroll`（`consume_item`） | 撤回进度、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/join_acovia` | `item_hook/use_invitation`（`consume_item`） | 撤回 `item_hook/use_invitation`，授予 `welcome_to_acovia` |
| `acovia:hook/advancement/use_control_panel` | `item_hook/use_control_panel`（`consume_item`） | 分类手位、写 `command_poi`、打开控制面板 |

`respawn` 的全服公告格式为 `<玩家> was pulled back from the brink of death by the rebirth flower`。Eroven 与 Rewind Scroll 均以 `spreadplayers 172.5 66.5 1 1 false @s` 在主世界选择落点；死亡保护与消耗动画由配方组件定义，函数只负责传送与表现。

`join_acovia` 不直接发放礼包：礼包由 `welcome_to_acovia` 的奖励函数 `hook/new_player_gift` 发放，因此重复使用邀请函不会重复发放。

## 附魔行为

| 函数 | 调用者 | 行为 |
| --- | --- | --- |
| `acovia:hook/enchantment/toggle_mob_ai` | `control_ai`（`post_piercing_attack`） | 切换 16 格内最近非玩家实体的 `NoAI`，使其面向执行者并显示粒子 |
| `acovia:hook/enchantment/destroy_arrow` | `destroy`（命中方块或实体） | 生成粒子，召唤威力 128 的 TNT，移除执行实体 |
| `acovia:hook/enchantment/explode_arrow` | `explode`（命中方块或实体） | 生成粒子；非主世界额外召唤威力 4 的 TNT，移除执行实体（仅限箭） |
| `acovia:hook/enchantment/lightning_hit_block` | `lightning`（`hit_block`） | 在落点 3 格内选择最近的实体（排除箭）召唤闪电 |
| `acovia:hook/enchantment/strike_lightning` | `lightning`（`post_attack`） | 在受击者位置召唤闪电 |
| `acovia:hook/enchantment/imprison_target` | `imprison`（`post_attack`）或成书点击 | 将不在 `acovia:niravos` 的目标送入该维度，随后播放音效、粒子与 1 秒失明 |

`imprison_target` 的执行顺序如下：

```mcfunction
execute unless dimension acovia:niravos in acovia:niravos run spreadplayers 0.0 0.0 64 5120 false @s
execute if dimension acovia:niravos run return 0
playsound minecraft:item.totem.use master @s ~ ~ ~
particle minecraft:end_rod ~ ~ ~ 0.24 0.24 0.24 0.3 256 force
effect give @s minecraft:blindness 1 0 true
```

第二条命令以调用时的执行维度判断：目标已在 `acovia:niravos` 时立即返回；目标在其他维度时，`spreadplayers` 将其送入 `acovia:niravos`，但函数的执行维度与执行位置仍是原维度的原位置。因此后续命令中，音效以原位置为声源发送给目标，粒子留在原位置，失明作用于目标。

附魔函数以攻击者、受击者或箭为执行者，具体取决于附魔 JSON 中的 `affected` 与 `enchanted`。修改时不得假定 `@s` 一定是玩家。`imprison_target` 的传送判定排除已在 `acovia:niravos` 的目标，避免重复传送。

## 商店注入

以下函数修改最近的村民，必须在目标村民 5 格内执行：

| 函数 | 行为 |
| --- | --- |
| `acovia:set/log_store` | 写入 9 条原木交易，1 绿宝石换 12 个，上限 256 |
| `acovia:set/stone_store` | 写入 13 条石材交易，1 绿宝石换 12 个 |
| `acovia:set/magic_book_store` | 写入纸张、原版附魔书与自定义附魔书交易 |

`log_store` 与 `stone_store` 将村民等级设为 5；`magic_book_store` 不修改等级。三个函数都只合并 `Invulnerable` 与 `Offers`（`log_store`、`stone_store` 另设 `VillagerData`），不生成村民。

### 附魔商店交易

| 支付 | 获得 | 单次交付 | 上限 |
| --- | --- | --- | --- |
| 纸 ×16 | 绿宝石 ×1 | 1 | 256 |
| 绿宝石 ×12 | 耐久 III 附魔书 | 1 | 256 |
| 绿宝石 ×16 | 经验修补附魔书 | 1 | 256 |
| 绿宝石 ×32 + 钻石 ×1 | Lightning 附魔书 | 8 | 256 |
| 绿宝石 ×48 + 钻石 ×1 | Control_AI 附魔书 | 12 | 256 |
| 绿宝石 ×48 + 钻石 ×1 | Makeway 附魔书 | 12 | 256 |
| 绿宝石 ×48 + 钻石 ×1 | Explode 附魔书 | 12 | 256 |
| 绿宝石 ×64 + 钻石 ×1 | Destory 附魔书 | 16 | 0（仅展示） |

自定义附魔书不再要求魔导书作为底物，交易直接产出附魔书。

## 发放函数

| 函数 | 执行者 | 行为 |
| --- | --- | --- |
| `acovia:get/fly_tool` | 玩家 | 在当前位置生成微型飞行坐骑 |
| `acovia:get/invitation` | 玩家 | 发放 1 张 Invitation |
| `acovia:item/give_control_panel` | 玩家 | 从 `acovia:item/control_panel` 战利品表发放 1 个控制面板 |

`fly_tool` 生成 `minecraft:happy_ghast`，属性为 `minecraft:scale: 0.2` 与 `minecraft:flying_speed: 0.055`，并带有 `Invulnerable`、`NoAI`、`Silent` 与 `Tags: [Acovia]`。`get/compass` 与根目录的 `fly_tool` 不在当前数据包中。

## 调用约定

1. 外部入口必须保持稳定：`acovia:load`、`acovia:item/give_control_panel`、`acovia:set/*`、`acovia:get/*`。其余目录为内部实现，重命名时必须在同一提交中更新进度、判据、对话与文档。
2. 需要玩家上下文的函数通过 `execute as <玩家> run function ...` 调用；`set/*` 需要执行位置靠近目标村民。
3. `command_poi` 是唯一由数据包创建的计分板，用于动作分发与稳态标记；不得把它当作通用数据存储。玩家身份仍由 `welcome_to_acovia` 进度表示。
4. 每个 `poi_command/` 处理器必须以 `reserved_state` 开头；否则分发后分值会停留在动作值，导致 tick 进度重复触发。
5. 调试时可用 `/schedule list` 检查周期任务，用 `/function acovia:<path>` 直接执行入口函数，用 `/scoreboard players get <玩家> command_poi` 检查分发状态。
6. 新增周期任务必须遵循“先清除、再排期”的顺序，否则 `/reload` 后会出现重复执行。
7. 越界保护由进度与判据驱动，不新增 `cycle/` 传送任务；需要调整保护区时修改 `predicate/is_beyond_border`。
