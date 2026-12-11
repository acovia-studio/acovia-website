# 进度与判据

进度位于 `data/acovia/advancement/`，判据位于 `data/acovia/predicate/`。数据包不使用进度树展示玩法流程；进度按用途分为成员身份、物品钩子与 tick 监听三类。

## 进度分类

| 类型 | 目录 | 是否显示 | 作用 |
| --- | --- | --- | --- |
| 成员身份 | `welcome_to_acovia` | 显示在进度界面 | 表示玩家已正式加入，奖励新手礼包 |
| 物品钩子 | `item_hook/` | 不显示 | 将物品使用、背包变化接到函数 |
| tick 监听 | `tick_listener/` | 不显示 | 每 tick 检查位置或分数条件 |

本数据包的事件钩子进度不设置 `display` 字段。`welcome_to_acovia` 有 `display`，但条件为 `minecraft:impossible`，只能由函数或命令授予。

## 进度一览

| 进度 | 触发器 | 条件 | 奖励函数 |
| --- | --- | --- | --- |
| `welcome_to_acovia` | `minecraft:impossible` | 无；由 `join_acovia` 或命令授予 | `acovia:hook/new_player_gift` |
| `item_hook/use_eroven` | `minecraft:used_totem` | 不死图腾，且 `custom_data` 含 `acovia:eroven` | `acovia:hook/advancement/respawn` |
| `item_hook/use_rewind_scroll` | `minecraft:consume_item` | `custom_data` 含 `acovia:rewind_scroll` | `acovia:hook/advancement/to_spawnpoint` |
| `item_hook/use_invitation` | `minecraft:consume_item` | `custom_data` 含 `acovia:invitation` | `acovia:hook/advancement/join_acovia` |
| `item_hook/use_control_panel` | `minecraft:consume_item` | `custom_data` 含 `acovia:control_panel` | `acovia:hook/advancement/use_control_panel` |
| `item_hook/rearm_control_panel` | `minecraft:inventory_changed` | 背包中出现 `custom_data` 含 `acovia:control_panel_temp` 的物品 | `acovia:hook/advancement/rearm_control_panel` |
| `tick_listener/beyond_border` | `minecraft:location` | 玩家满足判据 `acovia:is_beyond_border` | `acovia:hook/advancement/border_tip` |
| `tick_listener/trigger_command_poi` | `minecraft:tick` | `command_poi` 分数不在 1–2 之间 | `acovia:hook/advancement/trigger_command_poi` |

`welcome_to_acovia` 的显示属性为：标题 `Welcome To Acovia!`，描述 `Join Acovia!`，图标 `nether_star`，背景 `block/redstone_block`。该进度没有可完成的原版条件，只作为成员标记存在。

## 触发与复位

原版进度在同一玩家身上只会完成一次；完成后再次满足条件不会重复执行奖励函数。每个钩子在完成行为后撤回自己的触发器，使下一次满足条件时可以再次触发：

```mcfunction
advancement revoke @s only acovia:item_hook/use_eroven
```

`acovia:cycle/reset_triggers` 每 1200 tick 撤回以下进度，作为钩子中途失败时的兜底：

```text
item_hook/use_eroven        item_hook/use_invitation
item_hook/use_rewind_scroll item_hook/use_control_panel
tick_listener/beyond_border tick_listener/trigger_command_poi
```

该函数不撤回 `welcome_to_acovia`，也不撤回 `item_hook/rearm_control_panel`。前者表示成员身份，必须保留；后者由钩子自身撤回，用于持续监听背包变化。

## tick 监听

### beyond_border

`tick_listener/beyond_border` 使用 `minecraft:location` 触发器，条件为判据 `acovia:is_beyond_border`。`location` 每 20 tick 触发一次；只要玩家仍在越界区域，奖励函数撤回后下一周期会再次触发，因此会持续掉血，与是否移动无关。

奖励函数 `hook/advancement/border_tip` 先撤回进度，再显示 actionbar 并调用 `hook/border_damage`。伤害为 2 点魔法伤害，并生成粒子。判定与豁免区域见[多维度](/develop/datapack/dimensions#边界与保护)。

### trigger_command_poi

`tick_listener/trigger_command_poi` 使用 `minecraft:tick` 触发器，条件为分数 **不在** 1–2 之间：

```json
{
  "trigger": "minecraft:tick",
  "conditions": {
    "player": {
      "type": "minecraft:inverted",
      "term": {
        "type": "minecraft:entity_scores",
        "entity": "this",
        "scores": { "command_poi": { "min": 1, "max": 2 } }
      }
    }
  }
}
```

奖励函数撤回进度、重新启用 trigger，并按分数分发到 `poi_command/*`。具体处理函数先复位分数；未匹配任何编码时，分发末尾也会把分数复位为 1 或 2。编码与流程见[职业与菜单](/develop/datapack/jobs#command-poi-协议)。

## 判据

| 判据 | 条件 | 用途 |
| --- | --- | --- |
| `acovia:is_beyond_border` | 位于主世界，且位置既不在 `x,z ∈ [-512, 512]` 内，也不在东侧保留区 `x ∈ [4096, 6144]`、`z ∈ [-1024, 1024]` 内 | 边界提示与伤害 |
| `acovia:has_permission` | 主手持有匹配作者、标题、页内容与 `custom_data` 的成书 | 未接入；供外部命令或插件调用 |
| `acovia:item_is_empty` | `entity_properties.slots: {}` | 未被引用 |

`is_beyond_border` 由两个条件合成：维度为 `minecraft:overworld`，且位置不落在上述两个允许区域内。中央允许区为 `x,z ∈ [-512, 512]` 的主城与建造范围，含端点共 1025 格宽；东侧允许区是独立于中央范围的保留区，但当前世界边界只覆盖 `-4091..4091`，该区间在边界之外，正常游戏无法到达。若保留区仍需使用，必须先扩大边界；否则应删除判据中的这一段。

`has_permission` 只检查物品组件，不检查玩家权限组。任何带有相同组件的成书均可通过判定，因此只适用于受控环境。判据要求标题为 `The book of Niravos`，而当前配方生成 `The Book Of Niravos`，两者大小写不一致，详见[物品与配方](/develop/datapack/items#权限令牌)。

`item_is_empty` 的判据为 `entity_properties.slots: {}`，当前未被任何进度或函数引用。该判据不对物品作实际约束，不应作为空槽检查使用；如果后续没有用途，建议删除该文件。

## 验证

- `/advancement grant <玩家> only acovia:welcome_to_acovia`：模拟正式加入，检查礼包、面板配方与生存模式。
- `/advancement revoke <玩家> only acovia:welcome_to_acovia`：恢复访客状态，检查 `cycle/20t` 是否在 20 tick 内切回冒险模式。
- `/advancement grant <玩家> only acovia:item_hook/use_eroven`：直接测试奖励函数；其余物品钩子同理。
- `/scoreboard players set <玩家> command_poi 64`：测试职业分发；注意 `trigger` 目标需要 `enable` 后玩家才能使用 `/trigger`。
- `/execute as <玩家> if predicate acovia:<id> run say ok`：验证判据。
- 修改进度或判据后执行 `/reload`，再重复触发条件。

## 扩展约束

新增物品钩子必须满足以下条件：

1. 在 `advancement/item_hook/` 中创建 JSON，选择原版触发器，并在 `conditions` 中匹配物品或分数。
2. 在 `rewards.function` 中指定奖励函数；行为函数放在 `function/hook/advancement/` 或对应的生命周期目录。
3. 在奖励函数开头撤回该进度，保证行为可重复触发。
4. 触发条件依赖物品组件时使用 `custom_data`，不得依赖显示名称；`custom_data` 的键必须与配方一致。
5. 在 `cycle/reset_triggers` 中加入兜底撤回，除非该进度需要持续监听（如 `rearm_control_panel`）。
6. 在测试存档中验证首次触发、重复触发与重新进入后的状态。
7. 更新本页与[更新日志](/server/changelog)。
