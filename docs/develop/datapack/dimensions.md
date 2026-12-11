# 多维度

数据包通过 `dimension` 与 `dimension_type` 定义维度。`dimension` 描述生成器与生物群系来源，`dimension_type` 描述维度规则：时间、床、重生锚、天空与高度。两个目录均位于 `data/acovia/` 下。

## 维度一览

| 标识符 | 用途 | 类型 | 生成器 | 边界 |
| --- | --- | --- | --- | --- |
| `minecraft:overworld` | 建造 | 原版 | 原版 | 8182 格（越界伤害） |
| `acovia:resola` | 采集 | `minecraft:overworld` | 主世界噪声 | 无 |
| `acovia:niravos` | 流放（永夜古森林） | `acovia:niravos` | 固定古森林 | 无 |

主世界边界以 `(0, 0)` 为中心，边长 8182 格；其中 `[-512, 512]` 为中央受保护范围，东侧保留区的状态见[边界与保护](#边界与保护)。`acovia:resola` 使用主世界的 `multi_noise` 预设，`acovia:niravos` 固定使用 `acovia:ancient_forest` 群系。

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
      "preset": "overworld"
    }
  }
}
```

该维度没有保护规则，挖掘、爆破与红石装置均在此进行。数据包不自动把越界玩家送入该维度；主世界越界只触发伤害。进入资源维度由主城设施或管理命令完成。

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

`dimension_type/niravos.json` 的关键字段如下：

| 属性 | 值 | 效果 |
| --- | --- | --- |
| `has_fixed_time` | `true` | 时间固定，不使用昼夜循环 |
| `skybox` | `end` | 天空盒使用末地样式 |
| `height` / `logical_height` | `384` | 世界高度为 384 格，`min_y` 为 -64 |
| `has_skylight` | `true` | 有天空光 |
| `has_ceiling` | `false` | 没有基岩天花板 |
| `coordinate_scale` | `1.0` | 与主世界坐标 1:1 |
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

`hook/enchantment/imprison_target` 将目标传送至该维度，落点以原点为中心、最大半径 5120 格，命令的最小间距参数为 64 格。当前命令顺序是先传送、再判断目标是否已在 `acovia:niravos`，命中就 `return`；因此传送后的音效、粒子与失明不会执行，已在该维度的目标也不会重复传送。

## 边界与保护

`acovia:load` 每次加载时重设主世界边界：

```mcfunction
execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 8182
```

边界本身为边长 8182 格，覆盖 -4091 至 4091。真正的保护范围由判据 `acovia:is_beyond_border` 决定，越界不会传送：

| 区域 | 坐标 | 行为 |
| --- | --- | --- |
| 中央允许区 | `x,z ∈ [-512, 512]`（含端点，1025 格宽） | 正常游玩 |
| 东侧保留区 | `x ∈ [4096, 6144]`，`z ∈ [-1024, 1024]` | 判据中放行，但当前边界下不可达 |
| 其他主世界区域 | 上述两区之外 | 触发 `tick_listener/beyond_border` |

东侧保留区完全位于世界边界之外。正常游戏中玩家无法到达，因此它目前不会产生实际效果；要么扩大主世界边界，要么删除判据中的该区间。不要把它当作可用的建造区写进玩家指南。

`beyond_border` 使用 `minecraft:location` 触发器，奖励函数 `hook/advancement/border_tip` 撤回进度、显示 actionbar，并以 `execute as @s at @s` 调用 `hook/border_damage`。每次触发造成 2 点魔法伤害并生成粒子。`location` 每 20 tick 检查一次；只要玩家仍在越界区域，撤回后下一周期会再次触发，因此会持续掉血，与是否移动无关。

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

自定义维度是否执行 `DataVersion` 检查与升级，需按目标版本确认；保守做法是先在原版维度完成升级，再把区域文件移入自定义维度。
