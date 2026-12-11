# 世界生成

世界生成文件位于 `data/acovia/worldgen/`。数据包定义一个生物群系 `acovia:ancient_forest`，以及该群系使用的地物与放置规则。该群系由 `acovia:niravos` 固定使用；本页说明其组成与修改约束。

## 生物群系

`worldgen/biome/ancient_forest.json` 定义以下属性：

| 属性 | 值 |
| --- | --- |
| 降水 | 无（`has_precipitation: false`） |
| 温度 | `0.7` |
| 温度修饰 | `none` |
| 天空与雾颜色 | `#cfc3af` |
| 水色 | `#7f9fcf` |
| 雕刻器 | `cave`、`cave_extra_underground`、`canyon`、`nether_cave` |
| 生物生成（`spawners`） | 未声明，不配置动物生成 |

群系的 `features` 数组按生成阶段排列，当前内容如下：

| 阶段 | 内容 |
| --- | --- |
| 0 | 空 |
| 1 | 地下与地表熔岩湖 |
| 2 | `acovia:local_forest_rock` |
| 3 | 怪物房间（浅层与深层） |
| 4 | 巨型棕色蘑菇、巨型红色蘑菇 |
| 5 | 空 |
| 6 | 矿物、沙盘、黏土盘与沙砾盘 |
| 7 | 空 |
| 8 | 水源与熔岩源 |
| 9 | 古花、巨型丛林树、古草、丛林树、煤炭化石、古橡木、带灰化土的竹子、古云杉、原始松林树 |
| 10 | 顶层冻结 |

数组索引即生成阶段。修改顺序会改变地物进入的生成阶段，必须对照原版群系的阶段编号。

## 生成流程

地物由两部分组成：

- `configured_feature/` 定义地物本身，例如树木的高度、树叶类型与根系。
- `placed_feature/` 定义放置规则，例如出现次数、高度分布与生物群系过滤。

`feature/` 目录中的同名文件为历史遗留定义，不参与加载。修改地物时必须编辑 `configured_feature/` 与 `placed_feature/`；清理 `feature/` 前先确认没有脚本仍在引用，若确认无用应连同 `flower.list`、`get_all_flower.py` 的旧副本一起删除。

### 古树

`ancient_oak` 与 `ancient_spruce` 均使用巨型丛林树干放置器：

| 参数 | 值 |
| --- | --- |
| `type` | `minecraft:mega_jungle_trunk_placer` |
| `base_height` | 16 |
| `height_rand_a` | 16 |
| `height_rand_b` | 16 |
| 高度范围 | 16 至 48 |

树干、树叶与根系均由 `configured_feature` 定义：

- `ancient_oak` 的树叶为加权列表：杜鹃叶权重 9，开花杜鹃叶权重 1，即约 90% 与 10%。
- `ancient_spruce` 的树叶列表仅含云杉叶。
- 两者均使用 `jungle_foliage_placer`：`height` 为 2，`offset` 为 0，`radius` 为 3。
- 根系使用 `mangrove_root_placer`，`trunk_offset_y` 为 8 至 32，`max_root_length` 为 16，`max_root_width` 为 12，`random_skew_chance` 为 0.8；根系方块使用对应原木，泥泞根系使用泥土。

`ancient_oak` 的地表装饰器将树下可替换方块改为苔藓块，并铺苔藓地毯与开花杜鹃；`ancient_spruce` 改用灰化土，并生成甜浆果丛与萤火虫灌木。

### 古花与古草

`ancient_flower` 与 `ancient_grass` 为 `simple_block` 地物，使用 `rule_based_state_provider`：仅当目标位置可存活 `tall_grass` 时放置。

- `ancient_grass` 的权重为：矮草 20、高草 40、蕨 20、灌木 20。
- `ancient_flower` 的权重表由 `flower.list` 生成。该列表当前含 31 项，过滤以 `leaves` 结尾的 2 项后得到 29 项，每项权重 100。`get_all_flower.py` 读取 `flower.list`，过滤以 `leaves` 结尾的条目，并重写 `ancient_flower.json` 的权重表。

新增花朵时，必须更新 `flower.list`，在 `data/acovia/worldgen/configured_feature/` 目录运行 `python3 get_all_flower.py`，并检查 `configured_feature` 中的引用。脚本使用相对路径，换目录运行会读不到 `flower.list`。

### 放置规则

`placed_feature/` 中的出现次数与高度图如下：

| 放置文件 | 对应地物 | 次数 | 高度图 |
| --- | --- | --- | --- |
| `vegetal_ancient_flower` | `acovia:ancient_flower` | 32 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_ancient_grass` | `acovia:ancient_grass` | 128 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_ancient_oak` | `acovia:ancient_oak` | 64 | `OCEAN_FLOOR` |
| `vegetal_ancient_spruce` | `acovia:ancient_spruce` | 64 | `OCEAN_FLOOR` |
| `vegetal_fossil_coal` | `minecraft:fossil_coal` | 2 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_bamboo_some_podzol` | `minecraft:bamboo_some_podzol` | 2 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_jungle_tree` | `minecraft:jungle_tree` | 4 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_mega_jungle_tree` | `minecraft:mega_jungle_tree` | 4 | `MOTION_BLOCKING_NO_LEAVES` |
| `vegetal_trees_old_growth_pine_taiga` | `minecraft:trees_old_growth_pine_taiga` | 4 | `MOTION_BLOCKING_NO_LEAVES` |
| `surface_huge_brown_mushroom` | `minecraft:huge_brown_mushroom` | 稀有度 1/4 | `MOTION_BLOCKING_NO_LEAVES` |
| `surface_huge_red_mushroom` | `minecraft:huge_red_mushroom` | 稀有度 1/4 | `MOTION_BLOCKING_NO_LEAVES` |
| `local_forest_rock` | `minecraft:forest_rock` | 稀有度 1/2 | `MOTION_BLOCKING_NO_LEAVES` |

所有放置规则都应用 `surface_water_depth_filter`，最大水深为 0，并带有生物群系过滤。

## 修改约束

1. 在 `configured_feature/` 中修改或新增地物定义。
2. 在 `placed_feature/` 中定义放置规则。
3. 将放置后的地物加入 `biome/ancient_forest.json` 的 `features` 数组，并保持阶段索引正确。
4. 重启服务器。世界生成数据在世界加载时注册；`/reload` 不保证重新加载生成器。
5. 在新生成的区块中验证。已生成的区块不会改变。
6. 使用 `/place feature acovia:<id>` 可在当前位置单独测试地物。
7. 按[备份](/develop/maintain-save/backup)保留存档，并按[区域迁移](/develop/maintain-save/region-migration)处理需要保留的旧地形。

修改群系或地物后，旧区块仍保持原样；只有新生成的区块使用新设置。换种子只影响尚未生成的区块，不会重写旧区块；若需要让旧区域也使用新地形，必须删除或替换旧区域文件，或按[区域迁移](/develop/maintain-save/region-migration)处理。无法通过 `/reload` 完成。
