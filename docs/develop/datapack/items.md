# 物品与配方

`acovia-core` 不为自定义物品建立独立注册表。自定义物品是配方产出的原版物品，其身份由组件 `custom_data` 中的稳定键表示。本页规定各物品的组件、获取方式、触发条件与行为，以及权限令牌的判定规则。

## 定义模型

| 层 | 位置 | 职责 |
| --- | --- | --- |
| 定义层 | `recipe/` | 规定基础物品、外观、组件与合成方式 |
| 触发层 | `advancement/item_hook/` | 以 `custom_data` 识别物品的使用事件 |
| 行为层 | `function/hook/` | 执行传送、加入与流放等效果 |

物品定义遵循以下规则：

1. 物品身份由 `custom_data` 键确定，不得依赖 `item_name` 或 `item_model`。
2. 配方写入的 `custom_data` 键必须与进度 `conditions` 中匹配的键完全一致。
3. `item_name`、`item_model`、颜色与音效可以修改；`custom_data` 键是兼容性接口，修改它会使已有物品失去行为。
4. 需要区分实例的物品应使用独立键，不得复用其他物品的键。

源文件中的组件名可能带 `minecraft:` 前缀，也可能省略；本页示例为便于阅读可能省略前缀，以源文件为准。

## 物品一览

| 物品 | `custom_data` 键 | 获取 | 触发进度 | 行为 |
| --- | --- | --- | --- | --- |
| Eroven | `acovia:eroven` | 无序合成：任意花朵 + 钻石 | `item_hook/use_eroven` | 致命伤害时免死并送回主城 |
| Rewind Scroll | `acovia:rewind_scroll` | 无序合成：纸 + 末影珍珠 | `item_hook/use_rewind_scroll` | 使用 2 秒后送回主城 |
| Invitation | `acovia:invitation` | `acovia:get/invitation` | `item_hook/use_invitation` | 使用 1 秒后正式加入 |
| Control Panel | `acovia:control_panel` | 有序合成：4 铁锭 + 1 钻石 | `item_hook/use_control_panel` | 右键打开职业/服务器菜单，并恢复到原手 |
| Magic Rod | — | 有序合成：钻石、木棍、青金石 | — | Control_AI 的载体 |
| Make Way Rod | — | 有序合成：下界之星、命令方块 | — | 自带 Makeway，对土径铺路 |
| The Book Of Niravos | `acovia:permission` | 无序合成：书 + 命令方块 | — | Imprison 的载体，设计为权限令牌 |

## Eroven

Eroven 以不死图腾为基础物品，用于在致命伤害后保留玩家生命并将其送回主城。

### 定义

配方为无序合成，消耗 `#minecraft:flowers` 中的任意一项与一颗钻石，产出 1 个不死图腾。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:totem_of_undying",
  "components": {
    "item_model": "minecraft:torchflower",
    "item_name": {
      "text": "Eroven",
      "color": "gold",
      "shadow_color": [0, 0.7, 0.7, 0.5]
    },
    "minecraft:custom_data": { "acovia:eroven": true },
    "enchantment_glint_override": true,
    "death_protection": {
      "death_effects": [
        {
          "type": "apply_effects",
          "effects": [
            { "id": "minecraft:fire_resistance", "duration": 1000, "amplifier": 0 },
            { "id": "minecraft:resistance", "duration": 30, "amplifier": 9 },
            { "id": "minecraft:regeneration", "duration": 30, "amplifier": 9 }
          ]
        }
      ]
    },
    "equippable": {
      "slot": "head",
      "swappable": false,
      "equip_sound": "block.flowering_azalea.place"
    }
  }
}
```

`equippable` 允许玩家将 Eroven 装备在头部；`swappable` 为 `false`。

### 行为

玩家受到致命伤害时，`death_protection` 先给予以下状态，随后进度 `item_hook/use_eroven` 触发 `hook/advancement/respawn`：

| 状态 | 时长 | 等级 |
| --- | --- | --- |
| 抗火 | 50 秒（1000 tick） | I |
| 抗性提升 | 1.5 秒（30 tick） | X |
| 生命恢复 | 1.5 秒（30 tick） | X |

`hook/advancement/respawn` 依次执行：撤回 `item_hook/use_eroven`；向全服发送一条以玩家选择器开头的英文公告；生成末地烛粒子；施加 1 秒失明；在主世界以 `spreadplayers 172.5 66.5 1 1 false @s` 将玩家送往主城广场。

## Rewind Scroll

Rewind Scroll 以附魔书为基础物品，用于在消耗后返回主城。

### 定义

配方为无序合成，消耗纸与末影珍珠各一份，产出 1 本附魔书。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:enchanted_book",
  "components": {
    "item_model": "minecraft:paper",
    "item_name": { "text": "Rewind Scroll", "color": "light_purple" },
    "enchantment_glint_override": true,
    "max_stack_size": 1,
    "consumable": {
      "animation": "bow",
      "consume_seconds": 2,
      "has_consume_particles": false,
      "sound": { "sound_id": "" },
      "on_consume_effects": [
        { "type": "play_sound", "sound": { "sound_id": "item.totem.use" } }
      ]
    },
    "custom_data": { "acovia:rewind_scroll": true }
  }
}
```

`consumable.sound` 置空用于去掉原版进食音效；消耗完成时由 `on_consume_effects` 播放图腾音效。

### 行为

消耗动作耗时 2 秒。进度 `item_hook/use_rewind_scroll`（`minecraft:consume_item`）触发 `hook/advancement/to_spawnpoint`，后者撤回进度、生成末地烛粒子、施加 1 秒失明，并在主世界以 `spreadplayers 172.5 66.5 1 1 false @s` 将玩家送往主城广场。

## Invitation

Invitation 没有配方，只能由 `acovia:get/invitation` 发放，用于将访客转换为正式成员。

### 定义

`get/invitation` 发放的附魔书带有以下组件：

```json
{
  "id": "minecraft:enchanted_book",
  "components": {
    "item_name": { "text": "Invitation", "color": "aqua" },
    "item_model": "nether_star",
    "enchantment_glint_override": true,
    "max_stack_size": 1,
    "consumable": {
      "animation": "none",
      "consume_seconds": 1,
      "has_consume_particles": false,
      "sound": { "sound_id": "" },
      "on_consume_effects": [
        { "type": "play_sound", "sound": { "sound_id": "item.book.page_turn" } }
      ]
    },
    "custom_data": { "acovia:invitation": true }
  }
}
```

### 行为

消耗动作耗时 1 秒。进度 `item_hook/use_invitation`（`minecraft:consume_item`）只匹配 `custom_data` 中的 `acovia:invitation`，不限制基础物品。奖励函数 `hook/advancement/join_acovia` 撤回 `item_hook/use_invitation`，授予 `welcome_to_acovia`；该进度的奖励函数 `hook/new_player_gift` 负责切换生存模式并发放新手礼包。

## Magic Rod

Magic Rod 以金矛为基础物品，是 `acovia:control_ai` 的正常获取载体。

### 定义

配方为有序合成：

```text
AAA
CBC
AAA
```

`A` 为钻石，`B` 为木棍，`C` 为青金石。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:golden_spear",
  "components": {
    "item_name": { "text": "Magic Rod", "color": "light_purple" },
    "item_model": "stick",
    "minecraft:minimum_attack_charge": 1,
    "minecraft:piercing_weapon": { "sound": "entity.ender_dragon.shoot" },
    "minecraft:max_stack_size": 1,
    "attribute_modifiers": [
      {
        "type": "minecraft:attack_speed",
        "id": "minecraft:base_attack_speed",
        "operation": "add_value",
        "amount": -3.2
      }
    ]
  }
}
```

### 行为

Magic Rod 本身不含使用逻辑。`acovia:control_ai` 的 `attributes` 效果以 `add_multiplied_base` 将攻击伤害减少 100%，命中时由 `post_piercing_attack` 调用 `hook/enchantment/toggle_mob_ai`。附魔定义见[附魔](/develop/datapack/enchantments)。

## Make Way Rod

Make Way Rod 以金铲为基础物品，自带 `acovia:make_way` 附魔，用于将土径替换为石质路面。

### 定义

配方为有序合成，下界之星位于左下角，两枚命令方块位于第一行右端与第二行中间：

```text
"  B"
" B "
"A  "
```

`A` 为下界之星，`B` 为命令方块。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:golden_shovel",
  "components": {
    "item_name": { "text": "Make Way Rod", "color": "yellow" },
    "item_model": "minecraft:stick",
    "minecraft:max_stack_size": 1,
    "unbreakable": {},
    "minecraft:tool": {
      "can_destroy_blocks_in_creative": false,
      "default_mining_speed": 0,
      "rules": [
        { "blocks": "#minecraft:mineable/pickaxe", "correct_for_drops": true },
        { "blocks": "#minecraft:mineable/shovel", "correct_for_drops": true },
        { "blocks": "#minecraft:mineable/axe", "correct_for_drops": true },
        { "blocks": "#minecraft:mineable/hoe", "correct_for_drops": true }
      ]
    },
    "minecraft:enchantments": { "acovia:make_way": 1 }
  }
}
```

`default_mining_speed` 为 0，但四条 `tool.rules` 使镐、锹、斧、锄可挖掘的方块均正确掉落；`unbreakable` 使工具不消耗耐久。铺路行为由 Makeway 附魔完成。

## The Book Of Niravos

The Book Of Niravos 以成书为基础物品，携带 `acovia:imprison` 附魔，设计为权限令牌。当前配方生成的书因标题大小写不一致而无法通过判定，见[权限令牌](#权限令牌)。

### 定义

配方为无序合成，消耗书与命令方块各一份。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:written_book",
  "components": {
    "minecraft:max_stack_size": 1,
    "rarity": "epic",
    "item_model": "minecraft:enchanted_book",
    "enchantment_glint_override": false,
    "enchantments": { "acovia:imprison": 1 },
    "custom_data": { "acovia:permission": true },
    "unbreakable": {},
    "minecraft:written_book_content": {
      "author": "Acovia",
      "title": "The Book Of Niravos",
      "pages": [[{ "text": "..." }]]
    }
  }
}
```

书页中的 `ETERNITY` 片段带有 `click_event`，执行 `function acovia:hook/enchantment/imprison_target`。`click_event` 与文本同属一个组件；修改书页会使权限判定失败，必须同步维护 `click_event`。

### 行为

- 玩家手持该书命中生物时，`acovia:imprison` 的 `post_attack` 效果调用 `hook/enchantment/imprison_target`。
- 点击书页中的 `ETERNITY` 直接执行同一函数。
- 函数将不在 `acovia:niravos` 的目标送入该维度，落点以原点为中心、最大半径 5120 格，命令的最小间距参数为 64 格；目标已在该维度时不重复传送，也不播放传送表现。
- 该书的 `custom_data` 与书页内容满足 `predicate/has_permission` 的其他要求，但配方标题与判据中的标题大小写不一致，新合成的书不能通过判定；判定规则见[权限令牌](#权限令牌)。

## Control Panel

Control Panel 以 `minecraft:nether_star` 为基础物品，是玩家打开职业与服务器菜单的入口。

### 定义

配方为有序合成：

```text
" I "
"IDI"
" I "
```

`I` 为铁锭，`D` 为钻石。结果物品的关键组件如下（节选）：

```json
{
  "id": "minecraft:nether_star",
  "components": {
    "item_name": { "text": "Control Panel", "color": "gold", "bold": true },
    "lore": [
      { "text": "Right-click to open the control panel", "color": "gray", "italic": false },
      { "text": "Jobs · Server transfer", "color": "dark_gray", "italic": false }
    ],
    "rarity": "rare",
    "max_stack_size": 1,
    "enchantment_glint_override": true,
    "consumable": {
      "animation": "none",
      "sound": "minecraft:item.book.page_turn",
      "has_consume_particles": false,
      "consume_seconds": 0
    },
    "custom_data": { "acovia:control_panel": true }
  }
}
```

同一组组件同时用于 `recipe/control_panel.json`、`loot_table/item/control_panel.json` 与新手礼包的槽位 26。`acovia:item/give_control_panel` 从战利品表发放一个控制面板。

### 行为

右键触发 `item_hook/use_control_panel`（`minecraft:consume_item`），奖励函数 `hook/advancement/use_control_panel`：

1. 撤回 `item_hook/use_control_panel`。
2. 读取 `predicate/has_control_panel_mainhand` 与 `has_control_panel_offhand`：
   - 主手匹配：`command_poi=32`
   - 主手不匹配、副手匹配：`command_poi=33`
   - 两者都不匹配：`command_poi=34`
3. 直接执行 `dialog show @s acovia:menu`。

下一次 tick 的 `command_poi` 分发调用 `poi_command/restore_mainhand`、`restore_offhand` 或 `restore_inventory`。处理器先执行 `reserved_state` 回到 `1` 或 `2`，再按手位恢复：

```mcfunction
loot replace entity @s weapon.mainhand loot acovia:item/control_panel
loot replace entity @s weapon.offhand loot acovia:item/control_panel
loot give @s loot acovia:item/control_panel
```

`consumable.consume_seconds` 为 0，消耗在包处理阶段完成；分发在包处理之后执行，因此恢复不会被随后的消耗吞掉。实现不使用 `acovia_restore`、tag、宏函数或每 tick 轮询。

::: note
普通玩家通过配方或新手礼包获得控制面板；管理员可以用 `/function acovia:item/give_control_panel` 直接发放。控制面板的 `custom_data` 是兼容性接口，改名或改材质时不要修改它。
:::

## 新手礼包

`Acovia Starter Kit` 不是可合成物品，而是 `welcome_to_acovia` 的奖励产物。`hook/new_player_gift` 在授予进度时先将玩家设为生存模式，再发放一个黄色潜影盒，其 `item_name` 为 `Acovia Starter Kit`，颜色为 `#ff8f00`。

礼包使用潜影盒的全部 27 个槽位；烟花放在潜影盒内，不单独发放到玩家背包。内容按槽位规定如下：

| 槽位 | 内容 |
| --- | --- |
| 0 | 钻石 ×24 |
| 1 | 绿宝石 ×64 |
| 2 | 铁锭 ×64 |
| 3 | 云杉原木 ×64 |
| 4 | 烟花 ×64（`flight_duration` 为 1） |
| 5 | 面包 ×64 |
| 6 | 煤炭 ×32 |
| 7 | 火把 ×64 |
| 8 | 金苹果 ×8 |
| 9 | 钻石剑；耐久 III、经验修补 I |
| 10 | 钻石镐；耐久 III、经验修补 I |
| 11 | 钻石锹；耐久 III、经验修补 I |
| 12 | 钻石斧；耐久 III、经验修补 I |
| 13 | 弓；力量 V、耐久 III、经验修补 I |
| 14 | 箭 ×64 |
| 15 | 盾牌；耐久 III、经验修补 I |
| 16 | 鞘翅；耐久 III、经验修补 I |
| 17 | 末影珍珠 ×8 |
| 18 | 钻石头盔；耐久 III、经验修补 I |
| 19 | 钻石胸甲；耐久 III、经验修补 I |
| 20 | 钻石护腿；耐久 III、经验修补 I |
| 21 | 钻石靴；耐久 III、经验修补 I |
| 22 | 工作台 |
| 23 | 熔炉 |
| 24 | 白色床 |
| 25 | 水桶 |
| 26 | Control Panel |

礼包在每次授予 `welcome_to_acovia` 时发放一次。正常流程中该进度只授予一次，因此重复使用邀请函不会再次发放礼包；测试时须先撤回该进度。

## 商店集成

主城商店由 `function/set/` 中的函数写入最近的村民。三个函数均以执行位置为基准，选择 5 格内最近的村民，只合并 `Invulnerable` 与 `Offers`；`log_store` 与 `stone_store` 另设 `VillagerData` 等级 5，`magic_book_store` 不修改等级。三个函数都不生成村民。

### 资源管理局

`set/log_store` 设置村民等级 5，并写入 9 条原木交易；`set/stone_store` 设置村民等级 5，并写入 13 条石材交易。两类交易均为 1 颗绿宝石换 12 个方块。

| 函数 | 交易数 | 支付 | 获得 | 上限 |
| --- | --- | --- | --- | --- |
| `set/log_store` | 9 | 绿宝石 ×1 | 原木 ×12 | 256 |
| `set/stone_store` | 13 | 绿宝石 ×1 | 方块 ×12 | 前 9 条为 256；后 4 条未声明，采用游戏默认值 |

原木覆盖橡木、云杉、白桦、金合欢、樱花、丛林、深色橡木、红树与苍白橡木。石材覆盖圆石、石头、花岗岩、安山岩、闪长岩、砖块、沙子、沙砾、平滑石头、白色混凝土、黑色混凝土、深板岩与深板岩圆石。

### 附魔商店

`set/magic_book_store` 不设置村民等级，写入 8 条交易。自定义附魔书直接出售，不再要求魔导书作为底物。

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

交易上限为 `maxUses`。`maxUses` 为 0 的交易只能查看，不能成交。

## 权限令牌

`predicate/has_permission` 要求执行者主手物品同时满足以下条件：

1. 物品为 `minecraft:written_book`。
2. `custom_data` 含 `acovia:permission: true`。
3. `written_book_content.author` 为 `Acovia`。
4. `written_book_content.title` 为 `The book of Niravos`。
5. `written_book_content.pages` 与判据中记录的书页完全一致，包括颜色、混淆、删除线与 `click_event`。

数据包内没有引用该判据的进度或函数；判定必须由外部命令或插件执行。该判据只检查物品组件，不检查玩家权限组。任何带有相同组件的成书均可通过判定，因此只应在受控环境中使用。

::: warning
`book_of_niravos` 配方写入的标题是 `The Book Of Niravos`（`Of` 为大写），而 `has_permission` 匹配 `The book of Niravos`（`book`、`of` 为小写）。组件匹配区分大小写，因此新合成的书不能通过该判据。若权限令牌需要继续使用，必须统一两处标题。
:::

## 扩展约束

新增自定义物品必须满足以下条件：

1. 在 `recipe/` 中定义配方，确定基础物品、组件与合成方式；行为物品必须写入稳定的 `custom_data` 键。
2. 在 `advancement/item_hook/` 中定义触发器，匹配该 `custom_data`，奖励函数指向新的行为函数。
3. 在 `function/hook/` 中实现行为，并在函数开头撤回对应进度，保证行为可重复触发。
4. 若物品需要权限或特殊判定，在 `predicate/` 中定义判据，并使判据与配方组件逐字段一致。
5. 若物品通过商店发放，在对应的村民交易函数中添加条目，并声明 `maxUses`。
6. 在测试存档中验证合成、使用、死亡、重进与跨维度行为。
7. 更新本页、服务器玩法页与更新日志。
