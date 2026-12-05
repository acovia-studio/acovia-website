# 多维度

数据包通过 `dimension` 与 `dimension_type` 定义维度。`dimension` 描述生成器与生物群系来源，`dimension_type` 描述维度规则：时间、床、重生锚、天空与高度。两个目录均位于 `data/acovia/` 下。

## 维度一览

| 标识符 | 用途 | 类型 | 生成器 | 边界 |
| --- | --- | --- | --- | --- |
| `minecraft:overworld` | 建造 | 原版 | 原版 | 8182 格 |
| `acovia:resola` | 采集 | `minecraft:overworld` | 主世界噪声 | 无 |
| `acovia:niravos` | 流放 | `acovia:niravos` | 固定古森林 | 无 |

主世界世界边界以 `(0, 0)` 为中心，边长 8182 格。可安全活动的区域由判据另行限制，见[边界与保护](#边界与保护)。`acovia:resola` 使用主世界的 `multi_noise` 预设，`acovia:niravos` 固定使用 `acovia:ancient_forest` 群系。

### acovia:resola

`dimension/resola.json` 使用 `minecraft:overworld` 类型、主世界噪声设置与 `multi_noise` 的 `overworld` 预设：

```json
{
  "type": "minecraft:overworld",
  "generator": {
    "type": "minecraft:noise",
    "settings": "minecraft:overworld",
    "biome_source": {
      "type": "minecraft:multi_noise",
      "preset": "minecraft:overworld"
    }
  }
}
```

该维度没有保护规则，挖掘、爆破与红石装置均在此进行。数据包只定义维度本身，不提供入口或自动传送；进入方式由服务端入口（例如主城告示牌）或管理员命令负责。从主世界越界不会自动进入该维度。

### acovia:niravos

`dimension/niravos.json` 使用自定义类型 `acovia:niravos`，生成器沿用主世界噪声设置，生物群系固定为 `acovia:ancient_forest`：

```json
{
  "type": "acovia:niravos",
  "generator": {
    "type": "minecraft:noise",
    "settings": "minecraft:overworld",
    "biome_source": {
      "type": "minecraft:fixed",
      "biome": "acovia:ancient_forest"
    }
  }
}
```

`dimension_type/niravos.json` 定义以下规则：

| 属性 | 值 | 效果 |
| --- | --- | --- |
| `has_fixed_time` | `true` | 时间固定，不使用昼夜循环 |
| `skybox` | `end` | 天空盒使用末地样式 |
| `height` / `logical_height` | `384` | 世界高度为 384 格，`min_y` 为 -64 |
| `ambient_light` | `0.25` | 环境光为 0.25 |
| `visual/sky_color` | `#000000` | 天空为黑色 |
| `visual/fog_color` | `#181318` | 雾为近黑色 |
| `visual/ambient_light_color` | `#3f473f` | 环境光偏灰绿 |
| `visual/sky_light_color` | `#ac60cd` | 天光偏紫 |
| `visual/sky_light_factor` | `0.0` | 天光不参与光照 |
| `gameplay/bed_rule` | `can_set_spawn: never`、`can_sleep: never` | 床不能使用，也不能设置重生点 |
| `gameplay/respawn_anchor_works` | `false` | 重生锚无效 |
| `default_clock` | `minecraft:the_end` | 使用末地时钟 |
| `timelines` | `#minecraft:in_end` | 使用末地时间线 |
| `infiniburn` | `#minecraft:infiniburn_end` | 使用末地不可燃方块标签 |
| `has_ender_dragon_fight` | `false` | 不生成末影龙战斗 |
| `monster_spawn_light_level` | `15` | 怪物生成的光照条件 |
| `monster_spawn_block_light_limit` | `0` | 方块光上限为 0 |

`hook/enchantment/imprison_target` 将目标传送至该维度，落点以原点为中心、最大半径 5120 格，命令的最小间距参数为 64 格。目标已在该维度时不会重复传送，也不会播放传送表现。

## 边界与保护

`acovia:load` 每次加载时重设主世界世界边界：

```mcfunction
execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 8182
```

世界边界为边长 8182 格，范围为 -4091 至 4091。数据包不使用世界边界表示可活动区域，而由 `predicate/is_beyond_border` 定义两块保护区：

1. 中心保护区：`x ∈ [-512, 512]` 且 `z ∈ [-512, 512]`。
2. 东部矩形保护区：`x ∈ [4096, 6144]` 且 `z ∈ [-1024, 1024]`。

当前边界为 8182 格，东部保护区整体落在边界之外，实际不可达；只有中心保护区处于边界内。若需要启用东部保护区，应先把世界边界恢复到至少 12288 格。

判据要求执行者位于 `minecraft:overworld`，且不落在上述任一区域内。满足判据时，`tick_listener/beyond_border` 触发 `hook/advancement/border_tip`：

```mcfunction
advancement revoke @s only acovia:tick_listener/beyond_border
title @s actionbar {text:"You have exceeded the data-protected region!", color:"#ff8f00"}
execute as @s at @s run function acovia:hook/border_damage
```

`hook/border_damage` 对玩家造成 2 点魔法伤害，并生成尘埃粒子。触发器在奖励函数中撤回；玩家仍停留在保护区外时，位置条件再次满足会重新触发。`cycle/reset_triggers` 每 1200 tick 另行撤回 `beyond_border`，作为兜底。

数据包不提供越界传送。越界玩家必须自行返回保护区，或由服务端入口与管理员命令处理；旧版“越界送入 `acovia:resola`”的逻辑已移除。

世界边界按维度存储。主世界边界由加载函数重设；其他维度不设边界。若需为某维度设置边界，应在其维度数据中写入，或在函数中按维度执行 `worldborder`。

## 新增维度

新增维度必须满足以下条件：

1. 在 `data/acovia/dimension/` 下创建 `<标识符>.json`，声明 `type` 与 `generator`。
2. 若需要独立规则，在 `data/acovia/dimension_type/` 下创建类型文件，并在 `dimension` 中引用 `acovia:<标识符>`。
3. 噪声维度使用 `minecraft:noise` 生成器；生物群系来源可选 `multi_noise` 预设或 `fixed` 单群系。
4. 重启服务器。新增维度在世界加载时注册，`/reload` 不会创建对应的世界目录。
5. 进入维度验证生成、时间、床与重生规则。首次进入后，世界目录下会出现 `dimensions/acovia/<标识符>/`。
6. 按需添加边界、传送函数、备份规则、文档与更新日志条目。

最小维度定义如下：

```json
{
  "type": "minecraft:overworld",
  "generator": {
    "type": "minecraft:noise",
    "settings": "minecraft:overworld",
    "biome_source": {
      "type": "minecraft:multi_noise",
      "preset": "overworld"
    }
  }
}
```

## 删除与重命名

删除维度时，必须首先移除 `dimension` 与 `dimension_type` 文件，再处理世界目录中的 `dimensions/acovia/<标识符>/`。该目录不会自动删除，其中包含区块、实体、兴趣点与维度数据。删除前应确认没有玩家位于该维度，并按[备份](/develop/maintain-save/backup)保留存档。

重命名维度等于更换标识符。世界目录、数据包引用、传送函数、备份规则与文档必须同步修改。旧标识符的目录不会自动迁移。曾使用的标识符不应再分配给其他维度，以免旧数据被误读。

## 维度数据

每个维度在 `dimensions/<命名空间>/<标识符>/` 下拥有独立的 `region/`、`entities/`、`poi/` 与 `data/`。`data/minecraft/` 中保存该维度的世界边界、区块标签与袭击状态。

新增或修改维度生成器后，已生成的区块不会改变。新设置只影响尚未生成的区块。需要更换地形时，按[区域迁移](/develop/maintain-save/region-migration)处理，并先完成备份。
