# 内置函数

函数位于 `data/acovia/function/`，按调用来源与生命周期分层。加载入口只有 `load`；其余函数分别服务于周期任务、玩家生命周期、物品、附魔、商店与发放。本页规定各函数的输入上下文、副作用与调用约束。

## 分层

| 目录或文件 | 角色 | 调用方 | 接口性质 |
| --- | --- | --- | --- |
| `load.mcfunction` | 加载入口 | `#minecraft:load` | 外部 |
| `cycle/` | 周期任务 | 自调度 | 内部 |
| `player/` | 玩家准入与初始化 | 进度奖励、周期任务 | 内部 |
| `item/` | 物品行为 | 进度奖励 | 内部 |
| `enchantment/` | 附魔行为 | 附魔 `run_function`、成书点击 | 内部 |
| `entity/` | 商店交易注入 | 命令方块、管理员 | 外部 |
| `get/` | 发放物品与坐骑 | 命令方块、管理员 | 外部 |

`cycle/`、`player/`、`item/` 与 `enchantment/` 是数据包内部实现。修改这些函数时，必须在同一提交中同步引用它们的进度、判据或附魔 JSON。`load`、`get/` 与 `entity/` 是对外接口，可被命令方块或插件调用，其名称与执行上下文应保持稳定。

## 加载入口

`acovia:load` 在世界加载与 `/reload` 时执行，内容固定为：

```mcfunction
function acovia:cycle/teleport_outside_border
function acovia:cycle/reset_item_triggers
function acovia:cycle/enforce_whitelist
execute in minecraft:overworld run worldborder center 0.0 0.0
execute in minecraft:overworld run worldborder set 1024
```

规则如下：

1. `load` 不创建计分板，也不直接维护计时。
2. 三个 `cycle/` 函数在加载时各执行一次，并在函数内部排期。
3. 主世界边界在每次加载时重设为边长 1024 格，中心为 `(0, 0)`，范围为 -512 至 512。
4. 其他维度不设置世界边界。

## 周期任务

每个周期函数必须先清除自身调度，再重新排期：

```mcfunction
schedule clear acovia:cycle/<name>
schedule function acovia:cycle/<name> <interval>
```

该规则使 `/reload` 与重复执行 `load` 不会产生重复任务。

| 函数 | 间隔（tick） | 行为 |
| --- | --- | --- |
| `acovia:cycle/teleport_outside_border` | 20 | 对所有满足 `acovia:is_beyond_border` 的玩家，在 `acovia:resola` 中以原坐标为中心执行 `spreadplayers ~ ~ 16 16 false @s` |
| `acovia:cycle/enforce_whitelist` | 20 | 对无 `welcome_to_acovia` 的玩家执行访客模式；对已加入但处于冒险模式的玩家切回生存 |
| `acovia:cycle/reset_item_triggers` | 2400 | 撤回 `use_eroven`、`use_invitation` 与 `use_rewind_scroll`，作为触发器复位兜底 |

`reset_item_triggers` 不撤回 `welcome_to_acovia`；该进度表示成员身份，必须保留。

## 玩家生命周期

```text
无 welcome_to_acovia
  └─ cycle/enforce_whitelist（20 tick）
       └─ player/apply_visitor_mode
            ▸ 冒险模式 + actionbar 提示

使用 Invitation
  └─ advancement: use_invitation
       └─ item/on_use_invitation
            └─ grant welcome_to_acovia
                 └─ reward: player/setup_new_player
                      ▸ 生存模式 + Acovia Starter Kit
```

| 函数 | 执行者 | 前置条件 | 行为 |
| --- | --- | --- | --- |
| `acovia:player/apply_visitor_mode` | 玩家 | 无 `welcome_to_acovia` | 设为冒险模式，并在 actionbar 显示未加入白名单的提示 |
| `acovia:player/setup_new_player` | 玩家 | 首次获得 `welcome_to_acovia` | 设为生存模式，发放黄色潜影盒 `Acovia Starter Kit` |

`apply_visitor_mode` 的提示文本为 `You are not on the server whitelist and are playing as a visitor.`。该函数由周期任务每 20 tick 重复执行，因此未加入的玩家即使手动切换游戏模式，也会在下一次检查时被切回冒险模式。

`setup_new_player` 是 `welcome_to_acovia` 的奖励函数，在每次授予该进度时执行。正常流程中该进度只授予一次。礼包的槽位与内容见[物品与配方](/develop/datapack/items#新手礼包)。

::: note
准入是数据包内的软限制，只切换游戏模式并提示。服务端 `whitelist.json`、正版验证与权限组不在数据包控制范围内。
:::

## 物品行为

| 函数 | 触发进度 | 行为 |
| --- | --- | --- |
| `acovia:item/on_use_eroven` | `use_eroven`（`used_totem`） | 撤回进度、全服公告、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:item/on_use_rewind_scroll` | `use_rewind_scroll`（`consume_item`） | 撤回进度、粒子与 1 秒失明，随后送回主城广场 |
| `acovia:item/on_use_invitation` | `use_invitation`（`consume_item`） | 撤回 `use_invitation`，授予 `welcome_to_acovia` |

`on_use_eroven` 的全服公告格式为 `<玩家> was pulled back from the brink of death by the rebirth flower`。Eroven 与 Rewind Scroll 均以 `spreadplayers 172.5 66.5 1 1 false @s` 在主世界选择落点；死亡保护与消耗动画由配方组件定义，函数只负责传送与表现。

`on_use_invitation` 不直接发放礼包：礼包由 `welcome_to_acovia` 的奖励函数发放，因此重复使用邀请函不会重复发放。

## 附魔行为

| 函数 | 调用者 | 行为 |
| --- | --- | --- |
| `acovia:enchantment/toggle_mob_ai` | `control_ai`（`post_piercing_attack`） | 切换 16 格内最近非玩家实体的 `NoAI`，使其面向执行者并显示粒子 |
| `acovia:enchantment/destroy_arrow` | `destroy`（命中方块或实体） | 生成粒子，召唤威力 128 的 TNT，移除执行实体 |
| `acovia:enchantment/explode_arrow` | `explode`（命中方块或实体） | 生成粒子；非主世界额外召唤威力 4 的 TNT，移除执行实体（仅限箭） |
| `acovia:enchantment/lightning_hit_block` | `lightning`（`hit_block`） | 在落点 3 格内选择最近的实体（排除箭）召唤闪电 |
| `acovia:enchantment/strike_lightning` | `lightning`（`post_attack`） | 在受击者位置召唤闪电 |
| `acovia:enchantment/imprison_target` | `imprison`（`post_attack`）或成书点击 | 将不在 `acovia:niravos` 的目标送入该维度，随后播放音效、粒子与 1 秒失明 |

`imprison_target` 的执行顺序如下：

```mcfunction
execute unless dimension acovia:niravos in acovia:niravos run spreadplayers 0.0 0.0 64 5120 false @s
execute if dimension acovia:niravos run return 0
playsound item.totem.use master @s ~ ~ ~
particle minecraft:end_rod ~ ~ ~ 0.24 0.24 0.24 0.3 256 force
effect give @s minecraft:blindness 1 0 true
```

第二条命令以调用时的执行维度判断：目标已在 `acovia:niravos` 时立即返回；目标在其他维度时，`spreadplayers` 将其送入 `acovia:niravos`，但函数的执行维度与执行位置仍是原维度的原位置。因此后续命令中，音效以原位置为声源发送给目标，粒子留在原位置，失明作用于目标。

附魔函数以攻击者、受击者或箭为执行者，具体取决于附魔 JSON 中的 `affected` 与 `enchanted`。修改时不得假定 `@s` 一定是玩家。`imprison_target` 的传送判定排除已在 `acovia:niravos` 的目标，避免重复传送。

## 商店注入

以下函数修改最近的村民，必须在目标村民 5 格内执行：

| 函数 | 行为 |
| --- | --- |
| `acovia:entity/log_store` | 写入 9 条原木交易，1 绿宝石换 12 个，上限 256 |
| `acovia:entity/stone_store` | 写入 13 条石材交易，1 绿宝石换 12 个 |
| `acovia:entity/magic_book_store` | 写入纸张、原版附魔书与自定义附魔书交易 |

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

1. 外部入口必须保持稳定：`acovia:load`、`acovia:get/*`、`acovia:entity/*`。其余目录为内部实现，重命名时必须在同一提交中更新进度、判据、附魔与文档。
2. 需要玩家上下文的函数通过 `execute as <玩家> run function ...` 调用；`entity/*` 需要执行位置靠近目标村民。
3. 数据包不使用计分板保存状态。玩家身份、事件复位与条件判断分别由进度、周期函数与判据承担。
4. 调试时可用 `/schedule list` 检查周期任务，用 `/function acovia:<path>` 直接执行入口函数。
5. 新增周期任务必须遵循“先清除、再排期”的顺序，否则 `/reload` 后会出现重复执行。
