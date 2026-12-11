# 附魔

自定义附魔使用数据驱动的 `enchantment` JSON，位于 `data/acovia/enchantment/`。附魔声明适用物品、效果、成本与互斥关系；行为由原版效果类型或 `run_function` 调用 `function/hook/enchantment/` 完成。本页说明各附魔的配置与行为。

## 定义

每个附魔文件是一个 JSON 对象，字段含义如下：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `description` | 文本组件或字符串 | 附魔名称与颜色 |
| `anvil_cost` | 整数 | 铁砧操作每级的经验等级消耗 |
| `max_level` | 整数 | 最大等级；现有附魔均为 1 |
| `weight` | 整数 | 出现权重 |
| `min_cost` / `max_cost` | 对象 | 附魔台的成本范围 |
| `supported_items` | 标识符数组 | 可附魔的物品或物品标签 |
| `primary_items` | 标识符数组 | 可作为主要来源的物品 |
| `slots` | 字符串数组 | 生效槽位 |
| `exclusive_set` | 标识符数组 | 互斥附魔 |
| `effects` | 对象 | 按触发时机分组的效果列表 |

`effects` 的键是触发时机（如 `minecraft:hit_block`、`minecraft:post_attack`、`minecraft:post_piercing_attack`），值是效果数组。效果可使用原版类型（`explode`、`replace_block`、`item_damage`、`attributes` 等），也可通过 `run_function` 调用函数。需要复杂逻辑时，行为必须写入 `function/hook/enchantment/`，JSON 只声明触发条件与执行者。

## 附魔一览

| 标识符 | 名称 | 适用物品 | 效果 | 商店 |
| --- | --- | --- | --- | --- |
| `acovia:control_ai` | Control_AI | 金矛（Magic Rod） | 开关 16 格内最近实体（不含玩家）的 AI，并使其面向玩家 | 48 绿宝石 + 1 钻石，12 本 |
| `acovia:destroy` | Destory | 弓 | 命中后召唤威力 128 的 TNT；弓损坏 | 64 绿宝石 + 1 钻石，16 本 |
| `acovia:explode` | Explode | 弓 | 半径 4 格的爆炸 | 48 绿宝石 + 1 钻石，12 本 |
| `acovia:lightning` | Lightning | 弓 | 落点 3 格内最近的实体受到雷击 | 32 绿宝石 + 1 钻石，8 本 |
| `acovia:make_way` | Makeway | 金铲（Make Way Rod） | 将土径替换为石质路面 | 48 绿宝石 + 1 钻石，12 本 |
| `acovia:imprison` | Imprison | 成书 | 将目标送入 `acovia:niravos` | 不出售 |

商店价格由 `function/set/magic_book_store` 写入，单次交易交付多本附魔书。`min_cost` 与 `max_cost` 是附魔台成本，`anvil_cost` 是铁砧成本，两者均与商店价格无关。

## Control_AI

`acovia:control_ai` 适用于 `minecraft:golden_spear`，等级上限 1，仅主手生效，不与其他附魔互斥。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 5 |
| `min_cost` | `base: 25`，`per_level_above_first: 10` |
| `max_cost` | `base: 25`，`per_level_above_first: 12` |
| `supported_items` | `minecraft:golden_spear` |
| `slots` | `mainhand` |
| `exclusive_set` | 空 |

效果由两部分组成：

1. `minecraft:attributes`：以 `add_multiplied_base` 对 `minecraft:attack_damage` 施加 `-1`，使攻击伤害减少 100%。
2. `minecraft:post_piercing_attack`：调用 `acovia:hook/enchantment/toggle_mob_ai`。

`toggle_mob_ai` 选择执行位置 16 格内最近的非玩家实体，切换其 `NoAI` 状态，使其面向执行者，并生成铜火粒子。该附魔被列入 `data/minecraft/tags/enchantment/curse.json`，与绑定诅咒、消失诅咒同组。

## Destory

`acovia:destroy` 适用于弓，等级上限 1，仅主手生效。游戏内名称为 `Destory`，不是 `Destroy`。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 16 |
| `min_cost` | `base: 32`，`per_level_above_first: 16` |
| `max_cost` | `base: 64`，`per_level_above_first: 16` |
| `supported_items` | `minecraft:bow` |
| `slots` | `mainhand` |
| `exclusive_set` | `minecraft:infinity`、`minecraft:mending`、`minecraft:unbreaking` |

效果如下：

- `minecraft:item_damage`：以 `set` 将损伤设为 384，使弓在触发后损坏。
- `minecraft:hit_block`：当触发实体的 NBT 中 `item.id` 为 `minecraft:arrow` 时，生成半径 4、`block_interaction` 为 `tnt`、`create_fire` 为 `true`、归属使用者的爆炸，并调用 `acovia:hook/enchantment/destroy_arrow`。
- `minecraft:post_attack`：当伤害来源不是直接攻击时，生成半径 2、`block_interaction` 为 `tnt`、`create_fire` 为 `true` 的爆炸，并调用同一函数。

`destroy_arrow` 生成熔岩粒子，召唤 `explosion_power` 为 128、引信为 -1、`block_state` 为空气的 TNT，随后移除执行实体。TNT 的爆炸威力远高于原版 TNT。

## Explode

`acovia:explode` 适用于弓，等级上限 1，主手或副手均可生效。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 16 |
| `min_cost` | `base: 32`，`per_level_above_first: 16` |
| `max_cost` | `base: 64`，`per_level_above_first: 16` |
| `supported_items` | `minecraft:bow` |
| `slots` | `mainhand`、`offhand` |
| `exclusive_set` | 空 |

效果如下：

- `minecraft:hit_block`：当触发实体的 `item.id` 为 `minecraft:arrow` 时，生成半径 4、`block_interaction` 为 `none`、`create_fire` 为 `true`、归属使用者的爆炸，并调用 `acovia:hook/enchantment/explode_arrow`。
- `minecraft:post_attack`：当伤害来源不是直接攻击时，生成半径 4、`block_interaction` 为 `none`、`create_fire` 为 `true` 的爆炸，并调用同一函数。

`explode_arrow` 生成末地烛、熔岩与爆炸粒子；若执行者不在主世界，额外召唤 `explosion_power` 为 4 的 TNT，然后移除执行实体（仅限箭）。

## Lightning

`acovia:lightning` 适用于弓，等级上限 1，仅主手生效，不与其他附魔互斥。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 5 |
| `min_cost` | `base: 25`，`per_level_above_first: 10` |
| `max_cost` | `base: 25`，`per_level_above_first: 12` |
| `supported_items` | `minecraft:bow` |
| `slots` | `mainhand` |
| `exclusive_set` | 空 |

效果如下：

- `minecraft:hit_block`：当触发实体的 `item.id` 为 `minecraft:arrow` 时，调用 `acovia:hook/enchantment/lightning_hit_block`，在落点 3 格内选择最近的实体（排除箭）召唤闪电。
- `minecraft:post_attack`：当伤害来源不是直接攻击时，调用 `acovia:hook/enchantment/strike_lightning`，在受击者位置召唤闪电。

## Makeway

`acovia:make_way` 适用于 `minecraft:golden_shovel`，等级上限 1，仅主手生效，不与其他附魔互斥。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 5 |
| `min_cost` | `base: 25`，`per_level_above_first: 10` |
| `max_cost` | `base: 25`，`per_level_above_first: 12` |
| `supported_items` | `minecraft:golden_shovel` |
| `slots` | `mainhand` |
| `exclusive_set` | 空 |

效果为 `minecraft:hit_block` 中的 `replace_block`：仅当命中方块匹配 `dirt_path` 时触发，在偏移 `[0, 0, 0]` 处以加权方块状态替换原方块。权重如下：

| 方块 | 权重 |
| --- | --- |
| `minecraft:stone` | 40 |
| `minecraft:stone_bricks` | 20 |
| `minecraft:cobblestone` | 20 |
| `minecraft:cracked_stone_bricks` | 10 |
| `minecraft:mossy_cobblestone` | 10 |

Make Way Rod 的配方直接写入 `acovia:make_way: 1`，因此无需附魔台即可获得该附魔。

## Imprison

`acovia:imprison` 适用于 `minecraft:written_book`，等级上限 1，主手或副手均可生效。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 16 |
| `min_cost` | `base: 32`，`per_level_above_first: 16` |
| `max_cost` | `base: 64`，`per_level_above_first: 16` |
| `supported_items` | `minecraft:written_book` |
| `slots` | `mainhand`、`offhand` |
| `exclusive_set` | 空 |

效果为 `minecraft:post_attack` 调用 `acovia:hook/enchantment/imprison_target`。函数将不在 `acovia:niravos` 的目标送入该维度，落点以原点为中心、最大半径 5120 格，命令的最小间距参数为 64 格。当前命令顺序是先传送、再判断目标是否已在 `acovia:niravos`，命中就 `return`；因此传送后的音效、粒子与失明不会执行，已在该维度的目标也不会重复传送。若要保留传送表现，需要把 `return` 移到传送前，或把表现放到 `return` 之前。成书页中的 `ETERNITY` 点击事件调用同一函数。

## 商店

`function/set/magic_book_store` 共写入 8 条交易：纸换绿宝石、耐久 III、经验修补，以及下表的 5 种自定义附魔书。这里只列自定义附魔书：

| 附魔书 | 支付 | 单次交付 | 交易上限 |
| --- | --- | --- | --- |
| Lightning | 32 绿宝石 + 1 钻石 | 8 本 | 256 |
| Control_AI | 48 绿宝石 + 1 钻石 | 12 本 | 256 |
| Makeway | 48 绿宝石 + 1 钻石 | 12 本 | 256 |
| Explode | 48 绿宝石 + 1 钻石 | 12 本 | 256 |
| Destory | 64 绿宝石 + 1 钻石 | 16 本 | 256 |

自定义附魔书直接出售，不再要求魔导书作为底物。修改价格、数量或 `maxUses` 时，必须同时更新 `magic_book_store`、[内置函数](/develop/datapack/functions)、[物品与配方](/develop/datapack/items)与[服务器玩法](/server/gameplay)。

## 扩展约束

新增附魔必须满足以下条件：

1. 在 `data/acovia/enchantment/` 下创建 JSON，声明 `supported_items`、`slots`、`effects` 与全部成本字段。
2. 若效果需要函数，在 `function/hook/enchantment/` 下创建函数，并在 JSON 中通过 `run_function` 引用。
3. 若附魔属于诅咒，将其加入 `data/minecraft/tags/enchantment/curse.json`。
4. 若需在商店出售，在 `magic_book_store` 中添加交易；价格、数量与 `maxUses` 必须与本页一致。
5. 在测试存档中使用 `/enchant`、铁砧与商店分别验证。
6. 更新本页与更新日志。

## 验证

- `/enchant <玩家> acovia:<id> 1` 可直接附加附魔。
- 铁砧用于验证 `anvil_cost` 与互斥关系。
- 商店交易需在村民旁执行 `function acovia:set/magic_book_store` 后检查。
- 弓类附魔应验证射击、命中方块、命中生物与耐久消耗。
- `imprison` 应验证目标已在 `acovia:niravos` 时不重复传送。
