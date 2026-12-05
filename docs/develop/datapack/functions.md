# 内置函数

函数位于 `data/acovia/function/`，按调用来源与生命周期分层。加载入口只有 `load`；其余函数分别服务于周期任务、进度奖励、附魔、商店与发放。本页规定各函数的输入上下文、副作用与调用约束。

## 分层

| 目录或文件 | 角色 | 调用方 | 接口性质 |
| --- | --- | --- | --- |
| `load.mcfunction` | 加载入口 | `#minecraft:load` | 外部 |
| `cycle/` | 周期任务 | 自调度 | 内部 |
| `hook/advancement/` | 进度奖励函数 | 进度 `rewards.function` | 内部 |
| `hook/enchantment/` | 附魔行为 | 附魔 `run_function`、成书点击 | 内部 |
| `hook/` | 玩家状态、边界伤害与礼包 | 周期任务、进度奖励 | 内部 |
| `set/` | 商店交易注入 | 命令方块、管理员 | 外部 |
| `get/` | 发放物品与坐骑 | 命令方块、管理员 | 外部 |

`cycle/` 与 `hook/`（含子目录）是数据包内部实现。修改这些函数时，必须在同一提交中同步引用它们的进度、判据或附魔 JSON。`load`、`set/` 与 `get/` 是对外接口，可被命令方块或插件调用，其名称与执行上下文应保持稳定。

## 加载入口

`acovia:load` 在世界加载与 `/reload` 时执行，内容固定为：

```mcfunction
function acovia:cycle/enforce_whitelist
function acovia:cycle/reset_triggers

execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 12288
```

规则如下：

1. `load` 不创建计分板，也不直接维护计时。
2. 两个 `cycle/` 函数在加载时各执行一次，并在函数内部排期。
3. 主世界世界边界在每次加载时重设为边长 12288 格，中心为 `(0, 0)`，范围为 -6144 至 6144。
4. 其他维度不设置世界边界。
5. 越界保护不通过 `load` 或 `cycle/` 执行，而由 `tick_listener/beyond_border` 与 `hook/advancement/border_tip` 完成。

## 周期任务

每个周期函数必须先清除自身调度，再重新排期：

```mcfunction
schedule clear acovia:cycle/<name>
schedule function acovia:cycle/<name> <interval>
```

该规则使 `/reload` 与重复执行 `load` 不会产生重复任务。

| 函数 | 间隔（tick） | 行为 |
| --- | --- | --- |
| `acovia:cycle/enforce_whitelist` | 20 | 对无 `welcome_to_acovia` 的玩家执行访客模式；对已加入但处于冒险模式的玩家切回生存 |
| `acovia:cycle/reset_triggers` | 1200 | 撤回 `item_hook/use_eroven`、`item_hook/use_invitation`、`item_hook/use_rewind_scroll` 与 `tick_listener/beyond_border`，作为触发器复位兜底 |

`reset_triggers` 不撤回 `tick_listener/first_join` 与 `welcome_to_acovia`；前者用于一次性初始化，后者表示成员身份，必须保留。

## 玩家生命周期

```text
无 welcome_to_acovia
  ├─ tick_listener/first_join（首次 tick）
  │    └─ hook/advancement/init_player
  │         ▸ 冒险模式
  └─ cycle/enforce_whitelist（20 tick）
       └─ hook/apply_visitor_mode
            ▸ 冒险模式 + actionbar 提示

使用 Invitation
  └─ item_hook/use_invitation
       └─ hook/advancement/join_acovia
            └─ grant welcome_to_acovia
                 └─ hook/new_player_gift
                      ▸ 生存模式 + Acovia Starter Kit
```

| 函数 | 执行者 | 前置条件 | 行为 |
| --- | --- | --- | --- |
| `acovia:hook/apply_visitor_mode` | 玩家 | 无 `welcome_to_acovia` | 设为冒险模式，并在 actionbar 显示未加入白名单的提示 |
| `acovia:hook/advancement/init_player` | 玩家 | 首次触发 `tick_listener/first_join` | 设为冒险模式 |
| `acovia:hook/advancement/join_acovia` | 玩家 | 使用 Invitation | 撤回 `item_hook/use_invitation`，授予 `welcome_to_acovia` |
| `acovia:hook/new_player_gift` | 玩家 | 获得 `welcome_to_acovia` | 设为生存模式，发放黄色潜影盒 `Acovia Starter Kit` |

`apply_visitor_mode` 的提示文本为 `You are not on the server whitelist and are playing as a visitor.`。该函数由周期任务每 20 tick 重复执行，因此未加入的玩家即使手动切换游戏模式，也会在下一次检查时被切回冒险模式。

`init_player` 由 `tick_listener/first_join` 调用，每位玩家只执行一次。数据包加载后，尚未持有该进度的在线玩家也会执行一次，随后由 `enforce_whitelist` 恢复成员的游戏模式。

`new_player_gift` 是 `welcome_to_acovia` 的奖励函数，在每次授予该进度时执行。正常流程中该进度只授予一次。礼包的槽位与内容见[物品与配方](/develop/datapack/items#新手礼包)。

::: note
准入是数据包内的软限制，只切换游戏模式并提示。服务端 `whitelist.json`、正版验证与权限组不在数据包控制范围内。
:::

## 边界行为

| 函数 | 调用者 | 行为 |
| --- | --- | --- |
| `acovia:hook/advancement/border_tip` | `tick_listener/beyond_border` | 撤回 `beyond_border`，显示 actionbar 提示，并调用 `hook/border_damage` |
| `acovia:hook/border_damage` | `hook/advancement/border_tip` | 对执行者造成 2 点魔法伤害，并生成尘埃粒子 |

`border_tip` 的提示文本为 `You have exceeded the data-protected region!`，颜色为 `#ff8f00`。函数以玩家为执行者、以玩家位置为执行位置调用 `border_damage`。玩家离开保护区后若再次进入越界区域，`beyond_border` 会重新触发；`reset_triggers` 另行提供兜底复位。

数据包不提供越界传送。玩家必须自行返回保护区，或由服务端入口与管理员命令处理。保护区的坐标范围见[多维度](/develop/datapack/dimensions#边界与保护)。

## 物品行为

| 函数 | 触发进度 | 行为 |
| --- | --- | --- |
| `acovia:hook/advancement/respawn` | `item_hook/use_eroven`（`used_totem`） | 撤回进度、全服公告、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/to_spawnpoint` | `item_hook/use_rewind_scroll`（`consume_item`） | 撤回进度、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:hook/advancement/join_acovia` | `item_hook/use_invitation`（`consume_item`） | 撤回 `item_hook/use_invitation`，授予 `welcome_to_acovia` |

`respawn` 的全服公告格式为 `<玩家> was pulled back from the brink of death by the rebirth flower`。Eroven 与 Rewind Scroll 均以 `spreadplayers 172.5 66.5 1 1 false @s` 在主世界选择落点；死亡保护与消耗动画由配方组件定义，函数只负责传送与表现。

`join_acovia` 不直接发放礼包：礼包由 `welcome_to_acovia` 的奖励函数 `hook/new_player_gift` 发放，因此重复使用邀请函不会重复发放。

## 附魔行为

| 函数 | 调用者 | 行为 |
| --- | --- | --- |
| `acovia:hook/enchantment/toggle_mob_ai` | `control_ai`（`post_piercing_attack`） | 切换 16 格内最近非玩家实体的 `NoAI`，使其面向执行者并显示粒子 |
| `acovia:hook/enchantment/destroy_arrow` | `destroy`（命中方块或实体） | 生成粒子，召唤威力 128 的 TNT，移除执行实体 |
| `acovia:hook/enchantment/explode_arrow` | `explode`（命中方块或实体） | 生成粒子；非主世界额外召唤威力 4 的 TNT，移除执行实体（仅限箭） |
| `acovia:hook/enchantment/lightning_hit_block` | `lightning`（`hit_block`） | 在落点 3 格内选择最近的实体（排除箭）召唤闪电 |
| `acovia:hook/enchantment/strike_lightning` | `lightning`（`post_attack`） | 在受击者位置召唤闪电 |
| `acovia:hook/enchantment/imprison_target` | `imprison`（`post_attack`）或成书点击 | 将不在 `acovia:niravos` 的目标送入该维度，随后播放音效、粒子与 1 秒失明 |

`imprison_target` 的执行顺序如下：

```mcfunction
execute unless dimension acovia:niravos in acovia:niravos run spreadplayers 0.0 0.0 64 5120 false @s
execute if dimension acovia:niravos run return 0
playsound minecraft:item.totem.use master @s ~ ~ ~
particle minecraft:end_rod ~ ~ ~ 0.24 0.24 0.24 0.3 256 force
effect give @s minecraft:blindness 1 0 true
```

第二条命令以调用时的执行维度判断：目标已在 `acovia:niravos` 时立即返回；目标在其他维度时，`spreadplayers` 将其送入 `acovia:niravos`，但函数的执行维度与执行位置仍是原维度的原位置。因此后续命令中，音效以原位置为声源发送给目标，粒子留在原位置，失明作用于目标。

附魔函数以攻击者、受击者或箭为执行者，具体取决于附魔 JSON 中的 `affected` 与 `enchanted`。修改时不得假定 `@s` 一定是玩家。`imprison_target` 的传送判定排除已在 `acovia:niravos` 的目标，避免重复传送。

## 商店注入

以下函数修改最近的村民，必须在目标村民 5 格内执行：

| 函数 | 行为 |
| --- | --- |
| `acovia:set/log_store` | 写入 9 条原木交易，1 绿宝石换 12 个，上限 256 |
| `acovia:set/stone_store` | 写入 13 条石材交易，1 绿宝石换 12 个 |
| `acovia:set/magic_book_store` | 写入纸张、原版附魔书与自定义附魔书交易 |

`log_store` 与 `stone_store` 将村民等级设为 5；`magic_book_store` 不修改等级。三个函数都只合并 `Invulnerable` 与 `Offers`（`log_store`、`stone_store` 另设 `VillagerData`），不生成村民。

### 附魔商店交易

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

自定义附魔书不再要求魔导书作为底物，交易直接产出附魔书。

## 发放函数

| 函数 | 执行者 | 行为 |
| --- | --- | --- |
| `acovia:get/fly_tool` | 玩家 | 在当前位置生成微型飞行坐骑 |
| `acovia:get/invitation` | 玩家 | 发放 1 张 Invitation |

`fly_tool` 生成 `minecraft:happy_ghast`，属性为 `minecraft:scale: 0.2` 与 `minecraft:flying_speed: 0.055`，并带有 `Invulnerable`、`NoAI`、`Silent` 与 `Tags: [Acovia]`。`get/compass` 与根目录的 `fly_tool` 不在当前数据包中。

## 调用约定

1. 外部入口必须保持稳定：`acovia:load`、`acovia:set/*`、`acovia:get/*`。其余目录为内部实现，重命名时必须在同一提交中更新进度、判据、附魔与文档。
2. 需要玩家上下文的函数通过 `execute as <玩家> run function ...` 调用；`set/*` 需要执行位置靠近目标村民。
3. 数据包不使用计分板保存状态。玩家身份、事件复位与条件判断分别由进度、周期函数与判据承担。
4. 调试时可用 `/schedule list` 检查周期任务，用 `/function acovia:<path>` 直接执行入口函数。
5. 新增周期任务必须遵循“先清除、再排期”的顺序，否则 `/reload` 后会出现重复执行。
6. 越界保护由进度与判据驱动，不新增 `cycle/` 传送任务；需要调整保护区时修改 `predicate/is_beyond_border`。
