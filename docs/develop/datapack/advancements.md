# 进度与判据

进度位于 `data/acovia/advancement/`，判据位于 `data/acovia/predicate/`。数据包不使用进度树展示玩法流程；进度按用途分为成员身份、物品触发器与状态触发器三类。

## 进度分类

| 类型 | 进度 | 是否显示 | 作用 |
| --- | --- | --- | --- |
| 成员身份 | `welcome_to_acovia` | 显示在进度界面 | 表示玩家已正式加入，奖励新手礼包 |
| 物品触发器 | `item_hook/use_eroven`、`item_hook/use_invitation`、`item_hook/use_rewind_scroll`、`item_hook/use_control_panel` | 不显示 | 将物品使用事件接到函数 |
| 状态触发器 | `tick_listener/trigger_command_poi`、`tick_listener/beyond_border` | 不显示 | 命令分发与越界告警 |

事件触发器与状态触发器没有 `display` 字段。`welcome_to_acovia` 有 `display`，但条件为 `minecraft:impossible`，只能由函数或命令授予。

## 进度一览

| 进度 | 触发器 | 条件 | 奖励函数 |
| --- | --- | --- | --- |
| `welcome_to_acovia` | `minecraft:impossible` | 无；由 `hook/advancement/join_acovia` 或命令授予 | `acovia:hook/new_player_gift` |
| `item_hook/use_eroven` | `minecraft:used_totem` | 物品为不死图腾，且 `custom_data` 含 `acovia:eroven` | `acovia:hook/advancement/respawn` |
| `item_hook/use_rewind_scroll` | `minecraft:consume_item` | `custom_data` 含 `acovia:rewind_scroll` | `acovia:hook/advancement/to_spawnpoint` |
| `item_hook/use_invitation` | `minecraft:consume_item` | `custom_data` 含 `acovia:invitation` | `acovia:hook/advancement/join_acovia` |
| `item_hook/use_control_panel` | `minecraft:consume_item` | `custom_data` 含 `acovia:control_panel` | `acovia:hook/advancement/use_control_panel` |
| `tick_listener/trigger_command_poi` | `minecraft:tick` | `command_poi` 不在 `1..2` | `acovia:hook/advancement/trigger_command_poi` |
| `tick_listener/beyond_border` | `minecraft:location` | 玩家满足 `acovia:is_beyond_border` | `acovia:hook/advancement/border_tip` |

`welcome_to_acovia` 的显示属性为：标题 `Welcome To Acovia!`，描述 `Join Acovia!`，图标 `nether_star`，背景 `block/redstone_block`。该进度没有可完成的原版条件，只作为成员标记存在。

`tick_listener/trigger_command_poi` 是唯一的命令分发入口。条件为 `command_poi` 不在稳态区间 `1..2`；满足条件时调用分发函数，撤回自身、启用触发计分板（没有分数时创建 `0`），并按分值执行对应的 `poi_command/` 处理器，详见[内置函数](/develop/datapack/functions#command_poi-调度)。

`tick_listener/beyond_border` 在玩家位置变化并满足判据时触发。奖励函数 `border_tip` 撤回该进度、显示 actionbar 提示并造成伤害；玩家仍停留在保护区外时，位置条件再次满足会重新触发。

## 触发与复位

原版进度在同一玩家身上只会完成一次；完成后再次满足条件不会重复执行奖励函数。每个物品钩子在完成行为后撤回自己的触发器，使下一次使用可以再次触发：

```mcfunction
advancement revoke @s only acovia:item_hook/use_eroven
```

`item_hook/use_control_panel` 的奖励函数 `hook/advancement/use_control_panel` 同样在第一行撤回自身。`tick_listener/trigger_command_poi` 由分发函数在每次触发时撤回，以便下一次分值变化时重新触发。

`acovia:cycle/reset_triggers` 每 1200 tick 撤回以下进度，作为触发器中途失败时的兜底：

```text
item_hook/use_eroven
item_hook/use_invitation
item_hook/use_rewind_scroll
item_hook/use_control_panel
tick_listener/beyond_border
tick_listener/trigger_command_poi
```

该函数不撤回 `welcome_to_acovia`；该进度表示成员身份，必须保留。周期任务不应依赖临时进度保存状态；需要玩家动作时使用 `command_poi`，需要成员身份时使用 `welcome_to_acovia`。

## 判据

| 判据 | 条件 | 用途 |
| --- | --- | --- |
| `acovia:has_control_panel_mainhand` | 主手为 `nether_star`，且 `custom_data` 含 `acovia:control_panel` | 控制面板主手分类 |
| `acovia:has_control_panel_offhand` | 副手为 `nether_star`，且 `custom_data` 含 `acovia:control_panel` | 控制面板副手分类 |
| `acovia:is_beyond_border` | 位于主世界，且不落在中心保护区或东部矩形保护区 | 越界提示与伤害 |
| `acovia:has_permission` | 主手持有匹配作者、标题、页内容与 `custom_data` 的成书 | 管理权限判定 |

`has_control_panel_mainhand` 与 `has_control_panel_offhand` 使用 `entity_properties.equipment`，只检查对应手位的物品与 `custom_data`，不依赖显示名称。`hook/advancement/use_control_panel` 用它们决定 `command_poi` 的 `32/33/34`。

`is_beyond_border` 由两个条件合成：

1. `entity_properties.location.dimension` 为 `minecraft:overworld`。
2. 位置不落在以下任一保护区内：
   - 中心保护区：`x ∈ [-512, 512]` 且 `z ∈ [-512, 512]`。
   - 东部矩形保护区：`x ∈ [4096, 6144]` 且 `z ∈ [-1024, 1024]`。

判据只描述可安全活动的区域，不负责传送。满足判据时由 `tick_listener/beyond_border` 触发提示与伤害，详见[多维度](/develop/datapack/dimensions#边界与保护)。

`has_permission` 只检查物品组件，不检查玩家权限组。任何带有相同组件的成书均可通过判定，因此只适用于受控环境。判据要求标题为 `The book of Niravos`，而当前配方生成 `The Book Of Niravos`，两者大小写不一致，详见[物品与配方](/develop/datapack/items#权限令牌)。

数据包另含 `acovia:item_is_empty`，其判据为 `entity_properties.slots: {}`，当前未被任何进度或函数引用。该判据不对物品作实际约束，不应作为空槽检查使用。

## 验证

- `/advancement grant <玩家> only acovia:welcome_to_acovia`：模拟正式加入，检查礼包与生存模式。
- `/advancement revoke <玩家> only acovia:welcome_to_acovia`：恢复访客状态，检查 `enforce_whitelist` 是否在 20 tick 内切回冒险模式。
- `/advancement grant <玩家> only acovia:item_hook/use_eroven`：直接测试奖励函数；`use_invitation`、`use_rewind_scroll` 与 `use_control_panel` 同理。
- `/execute as <玩家> if predicate acovia:has_control_panel_mainhand run say ok`：验证控制面板主手判据；副手判据用 `has_control_panel_offhand`。
- `/scoreboard players get <玩家> command_poi`：检查分发状态；控制面板使用后应回到 `1`。
- `/advancement revoke <玩家> only acovia:tick_listener/trigger_command_poi`：复位命令分发进度。
- `/execute as <玩家> if predicate acovia:is_beyond_border run say ok`：验证越界判据。
- 修改进度或判据后执行 `/reload`，再重复触发条件。

## 扩展约束

新增进度必须满足以下条件：

1. 在 `advancement/item_hook/` 或 `advancement/tick_listener/` 中创建 JSON，选择原版触发器，并在 `conditions` 中匹配物品或状态。
2. 在 `rewards.function` 中指定奖励函数，函数放在 `function/hook/advancement/` 或对应的 `function/hook/` 目录。
3. 物品触发器必须在奖励函数开头撤回该进度，保证行为可重复触发。
4. 触发条件依赖物品组件时使用 `custom_data`，不得依赖显示名称；`custom_data` 的键必须与配方一致。
5. 需要玩家上下文的后续动作优先写入 `command_poi`，由唯一 tick 分发处理；不要为每个物品新建 tick 进度。
6. 在测试存档中验证首次触发、重复触发与重新进入后的状态。
7. 更新本页与[更新日志](/server/changelog)。
