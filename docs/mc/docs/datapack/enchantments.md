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
| `supported_items` | 标识符或数组 | 可附魔的物品或物品标签 |
| `primary_items` | 标识符数组 | 可作为主要来源的物品 |
| `slots` | 字符串数组 | 生效槽位 |
| `exclusive_set` | 标识符数组 | 互斥附魔 |
| `effects` | 对象 | 按触发时机分组的效果列表 |

`effects` 的键是触发时机（如 `minecraft:hit_block`、`minecraft:post_attack`），值是效果数组。效果可使用原版类型（`explode`、`replace_block` 等），也可通过 `run_function` 调用函数。需要复杂逻辑时，行为必须写入 `function/hook/enchantment/`，JSON 只声明触发条件与执行者。

## 附魔一览

| 标识符 | 名称 | 适用物品 | 效果 | 商店 |
| --- | --- | --- | --- | --- |
| `acovia:explode` | Explode | 弓 | 命中生物或方块时产生半径 4 格的爆炸 | 4 绿宝石 + 1 钻石，1 本 |
| `acovia:lightning` | Lightning | 弓 | 命中生物或方块时召唤雷击 | 4 绿宝石 + 1 钻石，1 本 |
| `acovia:make_way` | Makeway | 铲子 | 将土径替换为石质路面；与效率、时运、精准采集互斥 | 4 绿宝石 + 1 钻石，1 本 |

商店价格由 `function/set/magic_book_store` 写入，每次交易交付 1 本附魔书。`min_cost` 与 `max_cost` 是附魔台成本，`anvil_cost` 是铁砧成本，两者均与商店价格无关。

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

- `minecraft:hit_block`：当触发实体属于 `#minecraft:arrows` 时，生成半径 4、`block_interaction` 为 `none`、`create_fire` 为 `false`、归属使用者并造成 `minecraft:player_explosion` 伤害的爆炸；爆炸位置相对命中点上移 0.5 格（`offset: [0, 0.5, 0]`），然后调用 `clear_self` 移除箭。
- `minecraft:post_attack`：当伤害来源不是直接攻击时，在受击者位置生成半径 4、`block_interaction` 为 `none`、`create_fire` 为 `false`、归属使用者并造成 `minecraft:player_explosion` 伤害的爆炸；不调用函数。

`block_interaction` 为 `none`，爆炸不破坏方块；`create_fire` 为 `false`，不会引燃周围方块。命中方块后，`hit_block` 中的 `clear_self` 会立即移除箭，避免箭再次落地时重复触发。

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

- `minecraft:hit_block`：当触发实体属于 `#minecraft:arrows` 时，在命中位置召唤 `minecraft:lightning_bolt`，然后调用 `clear_self` 移除箭。
- `minecraft:post_attack`：当伤害来源不是直接攻击时，在受击者位置召唤 `minecraft:lightning_bolt`；不调用函数。

命中方块后箭会被立即移除，不会重复触发。

## Makeway

`acovia:make_way` 适用于 `#shovels`，等级上限 1，仅主手生效；与效率、时运、精准采集互斥。

| 字段 | 值 |
| --- | --- |
| `anvil_cost` | 5 |
| `min_cost` | `base: 25`，`per_level_above_first: 10` |
| `max_cost` | `base: 25`，`per_level_above_first: 12` |
| `supported_items` | `#shovels` |
| `slots` | `mainhand` |
| `exclusive_set` | `minecraft:efficiency`、`minecraft:fortune`、`minecraft:silk_touch` |

效果为 `minecraft:hit_block` 中的 `replace_block`：仅当命中方块匹配 `dirt_path` 时触发，在偏移 `[0, 0, 0]` 处以加权方块状态替换原方块。权重如下：

| 方块 | 权重 |
| --- | --- |
| `minecraft:stone` | 40 |
| `minecraft:stone_bricks` | 20 |
| `minecraft:cobblestone` | 20 |
| `minecraft:cracked_stone_bricks` | 10 |
| `minecraft:mossy_cobblestone` | 10 |

另有一个 `minecraft:attributes` 效果，以 `add_multiplied_base` 对 `minecraft:mining_efficiency` 加 0；它不改变实际挖掘速度。

Make Way Rod 的配方直接写入 `acovia:make_way: 1`，因此无需附魔台即可获得该附魔。

## 商店

`function/set/magic_book_store` 共写入 6 条交易：纸换绿宝石、耐久 III、经验修补，以及下表的 3 种自定义附魔书。这里只列自定义附魔书：

| 附魔书 | 支付 | 单次交付 | 交易上限 |
| --- | --- | --- | --- |
| Lightning | 4 绿宝石 + 1 钻石 | 1 本 | 256 |
| Makeway | 4 绿宝石 + 1 钻石 | 1 本 | 256 |
| Explode | 4 绿宝石 + 1 钻石 | 1 本 | 256 |

自定义附魔书直接出售，不再要求魔导书作为底物。修改价格、数量或 `maxUses` 时，必须同时更新 `magic_book_store`、[内置函数](/mc/docs/datapack/functions)、[物品与配方](/mc/docs/datapack/items)与[服务器玩法](/mc/gameplay)。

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
- 弓类附魔应验证射击、命中方块与命中生物。
