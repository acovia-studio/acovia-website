# 切换至管理员模式

26.3 的客户端中，局域网联机可能不再提供“允许作弊”开关，无法像旧版本那样在游戏内把存档切到管理员模式。若你的客户端仍有该开关，优先用游戏内方式；否则按下面的文件切换操作。

Acovia 存档在根目录预留了两份元数据，用来在正常游玩与调试之间切换。这个操作只改 `level.dat`，不会改 `data/minecraft/` 下的游戏规则、时间、天气与种子。

## 存档元数据

| 文件 | 用途 |
| --- | --- |
| `level.dat` | 默认存档元数据，正常游玩使用 |
| `admin-level.dat` | 管理员模式元数据，对世界内进行调试时使用 |
| `level.dat_old` | 游戏自动保留的上一次 `level.dat` 副本 |

`level.dat` 仍保存默认游戏模式、出生点等字段。26.1 之后，游戏规则、时间、天气、种子与生成设置已经拆到 `data/minecraft/*.dat`，切换 `level.dat` 不会改变它们。

## 切换

先备份，再交换文件：

1. 停止游戏，确保世界未被占用。
2. 复制 `level.dat` 与 `admin-level.dat` 到带日期的备份目录；若 `level.dat_old` 存在，也一并复制。例如 `backup-2026-12-11/`。
3. 确认 `admin-level.dat` 存在，且 `normal-level.dat` 不存在，避免覆盖已有备份。
4. 将 `level.dat` 重命名为 `normal-level.dat`。
5. 将 `admin-level.dat` 重命名为 `level.dat`。
6. 启动游戏，进入世界后确认可以使用管理员命令。

恢复至正常模式：

1. 停止游戏。
2. 将当前 `level.dat` 重命名为 `admin-level.dat`。
3. 将 `normal-level.dat` 重命名为 `level.dat`。
4. 启动游戏，确认回到正常模式。
5. 如果第 2、3 步失败，直接从备份目录复制回 `level.dat`。

::: warning
不要在没有备份的情况下覆盖 `level.dat`。它保存默认游戏模式等字段；操作失误时，只能靠备份恢复。切换不会同步 `data/minecraft/*.dat` 中的规则、时间、天气与种子。
:::
