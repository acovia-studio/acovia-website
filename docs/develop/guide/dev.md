# 本地开发与调试

本地环境用于验证数据包改动，不得用于生产存档。测试世界必须独立于服务器世界，避免调试命令与实验性修改影响玩家数据。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| Minecraft | Java 版 26.x 服务端，推荐 Paper |
| Java | 与服务端版本匹配的运行时；26.x 要求 Java 25 |
| 数据包 | `acovia-core`，`pack_format` 为 121 |

## 安装数据包

1. 创建测试世界并启动一次服务端，使其生成 `world/` 目录。
2. 停止服务器。
3. 将 `acovia-core` 放入 `world/datapacks/acovia-core/`，或将打包后的 ZIP 放入 `world/datapacks/`。
4. 启动服务器，执行 `/datapack list`，确认数据包处于启用状态。
5. 若数据包未出现在列表中，检查目录层级：ZIP 根目录必须直接包含 `pack.mcmeta` 与 `data/`。

## 重载与重启

| 改动 | 操作 |
| --- | --- |
| 函数、进度、判据、配方、附魔、村民交易 | `/reload` |
| 新增或删除维度 | 重启服务器 |
| 修改世界生成、群系、地物 | 重启服务器，并生成新区块验证 |
| 修改 `pack.mcmeta` | 重启服务器 |
| 修改服务器配置或插件 | 重启服务器 |

`/reload` 会重新执行 `acovia:load`。周期函数在重新排期前清除自身调度，因此不会重复执行。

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
| `/function acovia:set/magic_book_store` | 在村民旁写入附魔商店交易 |
| `/advancement grant <玩家> only acovia:welcome_to_acovia` | 模拟正式加入，触发新手礼包 |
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
| 商店交易未更新 | 交易由 `function/set/` 写入村民的 `Offers` | 在村民旁执行对应函数，并在修改后 `/reload` |
| 附魔无法附加 | `supported_items` 不含目标物品，或 `exclusive_set` 冲突 | 检查附魔 JSON 与已有附魔 |
| 周期函数重复执行 | 函数未在重新排期前执行 `schedule clear` | 按“先清除、再排期”的顺序修正 |
| 玩家一直处于冒险模式 | 玩家没有 `acovia:welcome_to_acovia`，或 `enforce_whitelist` 未排期 | 检查进度状态与 `/schedule list` |
| 首次加入未进入冒险模式 | `tick_listener/first_join` 已被撤回或未注册 | 重新授予该进度，检查奖励函数路径 |
| 越界后没有提示或伤害 | `tick_listener/beyond_border` 未触发，或判据不匹配 | 检查 `is_beyond_border` 与玩家坐标、维度 |
| 使用邀请函后没有礼包 | `welcome_to_acovia` 已被授予，奖励不会重复执行 | 先撤回进度，再重新使用邀请函 |
| 世界生成没有变化 | 已生成的区块不随数据包修改而改变 | 在新区块中验证，或按[区域迁移](/develop/maintain-save/region-migration)处理 |

## 发布前检查

1. `/reload` 后无函数报错。
2. `acovia:load` 正常执行，两个周期任务已排期，主世界边界为 12288 格。
3. 三个维度均可进入；中心与东部保护区的越界提示与伤害正常，`acovia:resola` 由服务端入口进入。
4. 新玩家流程完整：访客模式 → 使用 Invitation → 生存模式与 Starter Kit。
5. 五个配方产物可合成；Eroven、Rewind Scroll 与 Invitation 的使用行为正确。
6. 六种附魔可附加，效果与商店价格一致。
7. 商店交易在村民旁执行后完整出现。
8. 新生成的区块使用预期群系与地物。
9. 按[备份](/develop/maintain-save/backup)完成生产存档备份。
