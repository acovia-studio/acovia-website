# 本地开发与调试

本地环境用于验证数据包改动，不得用于生产存档。测试世界必须独立于服务器世界，避免调试命令与实验性修改影响玩家数据。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| Minecraft | Java 版 26.x 服务端，Paper 或 Fabric 均可 |
| Java | 与服务端版本匹配的运行时；26.x 要求 Java 25 |
| 数据包 | `acovia-core`，`pack_format` 为 121 |

服务端核心必须与生产一致或接近。对话框、`/transfer` 与物品组件属于 26.x 机制，旧核心无法完整验证。

## 安装数据包

1. 创建测试世界并启动一次服务端，使其生成 `world/` 目录。
2. 停止服务器。
3. 将 `acovia-core` 放入 `world/datapacks/acovia-core/`，或将打包后的 ZIP 放入 `world/datapacks/`。
4. 启动服务器，执行 `/datapack list`，确认数据包处于启用状态。
5. 若数据包未出现在列表中，检查目录层级：ZIP 根目录必须直接包含 `pack.mcmeta` 与 `data/`。

## 重载与重启

| 改动 | 操作 |
| --- | --- |
| 函数、进度、判据、配方、附魔、对话框、物品改写 | `/reload` |
| 新增或删除维度 | 重启服务器 |
| 修改世界生成、群系、地物 | 重启服务器，并生成新区块验证 |
| 修改 `pack.mcmeta` | 重启服务器 |
| 修改服务器配置或插件 | 重启服务器 |

`/reload` 会重新执行 `acovia:load`。周期函数在重新排期前清除自身调度，因此不会重复执行；`item/arm_control_panel` 会恢复背包中残留的 temp 面板。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `/datapack list` | 查看已启用与可用的数据包 |
| `/reload` | 重新加载数据包 |
| `/function acovia:<path>` | 直接执行函数 |
| `/execute as <实体> at @s run function ...` | 以指定实体为执行者测试 |
| `/advancement grant <玩家> only acovia:<id>` | 检查进度状态 |
| `/advancement revoke <玩家> only acovia:<id>` | 复位进度 |
| `/enchant <玩家> acovia:<id> 1` | 附加附魔 |
| `/function acovia:get/invitation` | 发放邀请函 |
| `/function acovia:get/fly_tool` | 生成微型飞行坐骑 |
| `/function acovia:item/give_control_panel` | 发放控制面板 |
| `/loot give @s loot acovia:item/control_panel` | 通过战利品表发放面板 |
| `/recipe give @s acovia:control_panel` | 解锁面板配方 |
| `/dialog show @s acovia:menu` | 直接打开菜单 |
| `/scoreboard players get @s command_poi` | 查看当前命令触发分数 |
| `/scoreboard players set @s command_poi 64` | 直接模拟职业选择编码 |
| `/trigger command_poi set 64` | 以玩家身份触发（需已 `enable`） |
| `/team list` | 查看职业队伍与成员 |
| `/function acovia:set/log_store` | 在村民旁写入原木交易 |
| `/function acovia:set/stone_store` | 在村民旁写入石材交易 |
| `/function acovia:set/magic_book_store` | 在村民旁写入附魔书交易 |
| `/data get entity <实体>` | 检查实体数据与组件 |
| `/schedule list` | 查看已排期的函数 |
| `/place feature acovia:<id>` | 单独测试地物 |
| `/forceload add <区块>` | 保持测试区块加载 |

函数报错会在服务端日志中给出文件与行号。修改函数后必须先执行 `/reload`，再重复触发条件；不得仅依赖客户端提示判断结果。

## 故障诊断

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 数据包未加载 | `pack.mcmeta` 的 `pack_format` 不符，或目录层级错误 | 检查 `pack.mcmeta`、ZIP 根目录与 `/datapack list` 输出 |
| 加载函数未执行 | `data/minecraft/tags/function/load.json` 未包含 `acovia:load` | 检查标签文件；也可手动执行 `/function acovia:load` |
| 维度不存在 | 新增维度后未重启，或 `dimension` JSON 的生成器无效 | 查看启动日志中的维度注册错误；重启服务器 |
| 商店交易未更新 | 交易由函数写入村民的 `Offers` | 在村民旁执行对应函数，并在修改后 `/reload` |
| 附魔无法附加 | `supported_items` 不含目标物品，或 `exclusive_set` 冲突 | 检查附魔 JSON 与已有附魔 |
| 周期函数重复执行 | 函数未在重新排期前执行 `schedule clear` | 按“先清除、再排期”的顺序修正 |
| 玩家一直处于冒险模式 | 玩家没有 `acovia:welcome_to_acovia`，或 `cycle/20t` 未排期 | 检查进度状态与 `/schedule list` |
| 使用邀请函后没有礼包 | `welcome_to_acovia` 已被授予，奖励不会重复执行 | 先撤回进度，再重新使用邀请函 |
| 面板使用后消失 | `use_remainder` 或 `item_hook/rearm_control_panel` 缺失 | 检查配方组件、进度与 `item_modifier` |
| 面板残留 temp 状态 | `custom_data` 为 `acovia:control_panel_temp` 时未被改写 | 执行 `/item modify entity @s container.* acovia:rearm_control_panel`，并检查 `armed_control_panel` |
| 职业选择无反应 | `command_poi` 未启用、tick 监听进度未撤回或编码不一致 | 检查 `/scoreboard players get`、`/advancement` 与 `hook/advancement/trigger_command_poi` |
| 首次加入未初始化 | `command_poi` 未触发 `initialize_player` | 检查 `tick_listener/trigger_command_poi`、分发函数与玩家的 `command_poi` 分值 |
| 对话框打不开 | dialog JSON 未加载或 ID 拼写错误 | `/reload` 后手动 `/dialog show @s acovia:<id>` 验证 |
| 越界后持续掉血 | 玩家位于 `is_beyond_border` 的两个允许区之外 | 属预期行为；检查坐标与判据 |
| 越界后没有提示或伤害 | `tick_listener/beyond_border` 未触发，或判据不匹配 | 检查 `is_beyond_border` 与玩家坐标、维度 |
| 跨服传送失败 | 目标地址或端口错误、`function-permission-level` 不足、接收服未开启 `accepts-transfers`，或客户端不支持 `/transfer` | 检查 `transfer/login`、`transfer/kasomi`、`server.properties` 与目标服配置 |
| 世界生成没有变化 | 已生成的区块不随数据包修改而改变 | 在新区块中验证，或按[区域迁移](/develop/maintain-save/region-migration)处理 |

## 发布前检查

1. `/reload` 后无函数报错。
2. `acovia:load` 正常执行，`command_poi` 目标存在，`cycle/20t` 与 `cycle/reset_triggers` 已排期，主世界边界为 8182 格。
3. 三个维度均可进入；`acovia:niravos` 的时间、天空与床规则符合定义。
4. 边界行为：中央 `[-512, 512]` 正常；越界持续受伤；东侧保留区不受伤。
5. 新玩家流程完整：访客模式 → 使用 Invitation → 生存模式、礼包与面板配方。
6. 六个配方产物可合成；Eroven、Rewind Scroll、Invitation 与控制面板的使用行为正确。
7. 控制面板可反复打开菜单，temp 状态在 `/reload` 后自动恢复。
8. 九种职业可选择、可离开，聊天前缀正确。
9. 四个对话框可打开，职业与服务器按钮的编码正确；跨服传送在测试服验证。
10. 六种附魔可附加，效果与商店价格一致。
11. 商店交易在村民旁执行后完整出现。
12. 新生成的区块使用预期群系与地物。
13. 按[备份](/develop/maintain-save/backup)完成生产存档备份。
