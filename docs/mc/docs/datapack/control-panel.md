# 控制面板

Control Panel 是玩家的统一入口，用于打开对话框菜单：选择职业、切换服务器。物品本身不保存状态，菜单与分发逻辑全部由数据包实现。本页说明物品组件、使用与重新武装流程、菜单结构，以及四处组件定义的同步约束。

## 物品定义

配方 `acovia:control_panel` 为有序合成，图案如下：

```text
" I "
"IDI"
" I "
```

`I` 为铁锭，`D` 为钻石，消耗 4 铁锭与 1 钻石。结果物品为附魔书，关键组件如下（节选）：

```json
{
  "id": "minecraft:enchanted_book",
  "components": {
    "minecraft:item_name": { "text": "Control Panel", "color": "gold", "bold": true },
    "minecraft:rarity": "rare",
    "minecraft:max_stack_size": 1,
    "minecraft:enchantment_glint_override": true,
    "minecraft:item_model": "minecraft:nether_star",
    "minecraft:custom_data": { "acovia:control_panel": true },
    "minecraft:consumable": {
      "animation": "none",
      "sound": "minecraft:item.book.page_turn",
      "has_consume_particles": false,
      "consume_seconds": 0
    },
    "minecraft:use_remainder": {
      "id": "minecraft:enchanted_book",
      "components": {
        "minecraft:item_model": "minecraft:nether_star",
        "minecraft:custom_data": { "acovia:control_panel_temp": true }
      }
    }
  }
}
```

`consumable.consume_seconds` 为 0，右键即完成使用。`use_remainder` 会在物品被消耗后放回一件 **temp** 物品：名称、外观与 armed 相同，但不含 `consumable` 与 `use_remainder`，`custom_data` 为 `acovia:control_panel_temp`。上面的 JSON 只列差异字段；temp 的完整组件还包含 `item_name`、`lore`、`rarity`、`max_stack_size` 与 `enchantment_glint_override`。temp 状态只用于触发重新武装，不应承载其他逻辑。

## 使用流程

```text
右键使用
  └─ 消耗 armed 物品，放回 temp 物品
       └─ advancement item_hook/use_control_panel（consume_item，匹配 acovia:control_panel）
            └─ hook/advancement/use_control_panel
                 ├─ advancement revoke @s only acovia:item_hook/use_control_panel
                 └─ dialog show @s acovia:menu
```

使用进度必须先撤回，否则同一玩家第二次使用不会再次触发。撤回后即可重复打开菜单。

## 重新武装

temp 物品出现在 `container.*` 时，`inventory_changed` 触发器会把它变回 armed 物品；`weapon.*` 的情况见下文：

```text
inventory_changed（匹配 acovia:control_panel_temp）
  └─ hook/advancement/rearm_control_panel
       ├─ advancement revoke @s only acovia:item_hook/rearm_control_panel
       └─ item modify entity @s container.* acovia:rearm_control_panel
            └─ item_modifier/rearm_control_panel（filtered，只处理 temp）
                 └─ item_modifier/armed_control_panel（set_item + set_components）
```

`item_modifier/armed_control_panel` 是重新武装流程使用的 armed 定义：先 `set_item` 为附魔书，再写入完整组件。`item_modifier/rearm_control_panel` 只对携带 `acovia:control_panel_temp` 的物品放行，因此不会改写其他物品。

正常 rearm 钩子只处理 `container.*`；加载恢复才同时处理 `container.*` 与 `weapon.*`。从副手使用面板时，temp 可能留在 `weapon.offhand`，需要 `/reload` 或重启后才恢复；验证时要分别测试背包、主手与副手。

加载时执行一次恢复：

```mcfunction
item modify entity @a container.* acovia:rearm_control_panel
item modify entity @a weapon.* acovia:rearm_control_panel
```

该恢复用于服务器重启或 `/reload` 时，背包或手中残留的 temp 物品。

## 菜单

`dialog/menu.json` 是顶层菜单，type 为 `minecraft:multi_action`：

| 按钮 | action | 目标 |
| --- | --- | --- |
| Jobs | `show_dialog` | `acovia:job_select` |
| Switch Server | `show_dialog` | `acovia:server_select` |

两个子菜单的 `exit_action` 都返回 `acovia:menu`。菜单的具体跳转与 `command_poi` 协议见[职业与菜单](/mc/docs/datapack/jobs)。

`server_select` 提供四个按钮：

| 按钮 | `trigger command_poi set` | 处理函数 | 目标 |
| --- | --- | --- | --- |
| Acovia:Currently | 96 | `acovia:poi_command/switch_to_acovia` | 不传送；显示当前服务器提示 |
| Kasomi | 97 | `acovia:poi_command/switch_to_kasomi` → `acovia:transfer/kasomi` | `calc.acovia.net:30500` |
| Create | 98 | `acovia:poi_command/switch_to_create` → `acovia:transfer/create` | `calc.acovia.net:40500` |
| Login | 99 | `acovia:poi_command/switch_to_login` → `acovia:transfer/login` | `calc.acovia.net:10500` |

跨服传送使用 26.x 的 `/transfer` 命令，客户端会直接切换服务器，不经过代理排队。

## 获取方式

| 方式 | 入口 | 说明 |
| --- | --- | --- |
| 合成 | `recipe/control_panel.json` | 首次加入时由 `recipe give` 解锁，可在合成表中制作 |
| 管理员发放 | `function acovia:item/give_control_panel` | 通过 `loot_table/item/control_panel` 发放 |
| 新手礼包 | `loot_table/item/starter_kit.json` 槽位 26 | 正式加入时随礼包发放 |

## 维护约束

1. armed 物品的组件在四处重复定义：`recipe/control_panel.json` 的 `result.components`、`loot_table/item/control_panel.json`、`item_modifier/armed_control_panel.json`，以及 `loot_table/item/starter_kit.json` 槽位 26。修改任意一处必须在同一提交中同步另外三处。
2. `custom_data` 的两个键是接口：`acovia:control_panel` 表示可用状态，`acovia:control_panel_temp` 表示待重新武装状态。不得复用或重命名。
3. `consumable`、`use_remainder` 与 `item_hook/rearm_control_panel` 共同构成使用循环，缺一不可。删除 `use_remainder` 会使面板使用后消失；删除触发器会使 temp 物品永久保留。
4. `rearm_control_panel` 只应在 `inventory_changed` 上触发；`reset_triggers` 不撤回该进度，因为它需要持续监听背包变化。
5. 修改对话框时，按钮的 `command` 必须与 `command_poi` 协议中的编码一致，见[职业与菜单](/mc/docs/datapack/jobs)。

## 验证

```mcfunction
/function acovia:item/give_control_panel
/loot give @s loot acovia:item/control_panel
/recipe give @s acovia:control_panel
```

逐项检查：

1. 右键使用后面板不消失，菜单打开。
2. 分别从背包、主手、副手使用一次：关闭菜单后面板仍可用，且对应槽位中不再出现 `acovia:control_panel_temp`。
3. `/reload` 后手中或背包中的 temp 面板自动恢复为 armed。
4. 两名玩家同时打开菜单互不影响。
