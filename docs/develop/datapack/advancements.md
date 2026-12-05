# 进度与判据

进度位于 `data/acovia/advancement/`，判据位于 `data/acovia/predicate/`。数据包不使用进度树展示玩法流程；进度按用途分为成员身份、物品触发器与状态触发器三类。

## 进度分类

| 类型 | 进度 | 是否显示 | 作用 |
| --- | --- | --- | --- |
| 成员身份 | `welcome_to_acovia` | 显示在进度界面 | 表示玩家已正式加入，奖励新手礼包 |
| 物品触发器 | `item_hook/use_eroven`、`item_hook/use_invitation`、`item_hook/use_rewind_scroll` | 不显示 | 将物品使用事件接到函数 |
| 状态触发器 | `tick_listener/first_join`、`tick_listener/beyond_border` | 不显示 | 首次加入初始化与越界告警 |

事件触发器与状态触发器没有 `display` 字段。`welcome_to_acovia` 有 `display`，但条件为 `minecraft:impossible`，只能由函数或命令授予。

## 进度一览

| 进度 | 触发器 | 条件 | 奖励函数 |
| --- | --- | --- | --- |
| `welcome_to_acovia` | `minecraft:impossible` | 无；由 `hook/advancement/join_acovia` 或命令授予 | `acovia:hook/new_player_gift` |
| `item_hook/use_eroven` | `minecraft:used_totem` | 物品为不死图腾，且 `custom_data` 含 `acovia:eroven` | `acovia:hook/advancement/respawn` |
| `item_hook/use_rewind_scroll` | `minecraft:consume_item` | `custom_data` 含 `acovia:rewind_scroll` | `acovia:hook/advancement/to_spawnpoint` |
| `item_hook/use_invitation` | `minecraft:consume_item` | `custom_data` 含 `acovia:invitation` | `acovia:hook/advancement/join_acovia` |
| `tick_listener/first_join` | `minecraft:tick` | 无 | `acovia:hook/advancement/init_player` |
| `tick_listener/beyond_border` | `minecraft:location` | 玩家满足 `acovia:is_beyond_border` | `acovia:hook/advancement/border_tip` |

`welcome_to_acovia` 的显示属性为：标题 `Welcome To Acovia!`，描述 `Join Acovia!`，图标 `nether_star`，背景 `block/redstone_block`。该进度没有可完成的原版条件，只作为成员标记存在。

`tick_listener/first_join` 在玩家首次进入时执行一次 `init_player`，将玩家设为冒险模式。该进度不会被撤回，因此每位玩家只执行一次；数据包加载后，尚未持有该进度的在线玩家也会在下一次 tick 执行一次，随后由 `enforce_whitelist` 恢复成员的游戏模式。

`tick_listener/beyond_border` 在玩家位置变化并满足判据时触发。奖励函数 `border_tip` 撤回该进度、显示 actionbar 提示并造成伤害；玩家仍停留在保护区外时，位置条件再次满足会重新触发。

## 触发与复位

原版进度在同一玩家身上只会完成一次；完成后再次满足条件不会重复执行奖励函数。每个物品钩子在完成行为后撤回自己的触发器，使下一次使用可以再次触发：

```mcfunction
advancement revoke @s only acovia:item_hook/use_eroven
```

`acovia:cycle/reset_triggers` 每 1200 tick 撤回三个物品触发器与 `tick_listener/beyond_border`，作为钩子中途失败时的兜底。该函数不撤回 `first_join` 与 `welcome_to_acovia`；前者用于一次性初始化，后者表示成员身份，必须保留。

新增物品触发器时，奖励函数必须在开头包含对应的撤回命令；否则该物品的行为在兜底复位前只会生效一次。周期任务不应依赖 `minecraft:tick` 进度实现，应使用 `schedule`，见[内置函数](/develop/datapack/functions)。

## 判据

| 判据 | 条件 | 用途 |
| --- | --- | --- |
| `acovia:is_beyond_border` | 位于主世界，且不落在中心保护区或东部矩形保护区 | 越界提示与伤害 |
| `acovia:has_permission` | 主手持有匹配作者、标题、页内容与 `custom_data` 的成书 | 管理权限判定 |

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
- `/advancement grant <玩家> only acovia:item_hook/use_eroven`：直接测试奖励函数；`item_hook/use_invitation` 与 `item_hook/use_rewind_scroll` 同理。
- `/advancement revoke <玩家> only acovia:tick_listener/first_join` 后重新授予：验证首次加入初始化。
- `/execute as <玩家> if predicate acovia:is_beyond_border run say ok`：验证越界判据。
- 修改进度或判据后执行 `/reload`，再重复触发条件。

## 扩展约束

新增进度必须满足以下条件：

1. 在 `advancement/item_hook/` 或 `advancement/tick_listener/` 中创建 JSON，选择原版触发器，并在 `conditions` 中匹配物品或状态。
2. 在 `rewards.function` 中指定奖励函数，函数放在 `function/hook/advancement/` 或对应的 `function/hook/` 目录。
3. 物品触发器必须在奖励函数开头撤回该进度，保证行为可重复触发。
4. 触发条件依赖物品组件时使用 `custom_data`，不得依赖显示名称；`custom_data` 的键必须与配方一致。
5. 在测试存档中验证首次触发、重复触发与重新进入后的状态。
6. 更新本页与[更新日志](/server/changelog)。
