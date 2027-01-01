# 职业与菜单

职业使用原版队伍表示，队伍只用于聊天前缀与成员归属，不影响权限。本数据包没有修改 `friendlyFire`、`collisionRule` 等队伍默认选项，这些默认值仍按原版生效。选择入口是 Control Panel 的对话框；对话框按钮通过 `command_poi` 触发器把编码写回服务器，再由 tick 监听进度分发。本页说明队伍、`command_poi` 协议、对话框与初始化流程。

## 队伍

`acovia:job/setup` 在每次加载时创建队伍并设置前缀。重复执行不会重复创建；已存在的队伍保留原有成员。

| 职业 | 队伍 | 前缀 | 分类 | `command_poi` |
| --- | --- | --- | --- | --- |
| Warrior | `job_warrior` | `[Warrior]` 红色 | Combat | 64 |
| Miner | `job_miner` | `[Miner]` 灰色 | Gathering | 65 |
| Farmer | `job_farmer` | `[Farmer]` 绿色 | Production | 66 |
| Fisher | `job_fisher` | `[Fisher]` 蓝色 | Production | 67 |
| Builder | `job_builder` | `[Builder]` 黄色 | Construction | 68 |
| Redstone Engineer | `job_redstone` | `[Redstone]` 深红色 | Construction | 69 |
| Explorer | `job_explorer` | `[Explorer]` 淡紫色 | Exploration | 70 |
| Trader | `job_trader` | `[Trader]` 金色 | Economy | 71 |
| Alchemist | `job_alchemist` | `[Alchemist]` 青色（`aqua`） | Support | 72 |

离开职业使用编码 73。原版 `team join` 会先把玩家从原队伍移除，因此同一玩家只属于一个职业队伍。

## command_poi 协议

`command_poi` 是类型为 `trigger` 的计分板目标。`load` 创建该目标并对所有在线玩家执行 `scoreboard players enable`。对话框按钮通过 `trigger command_poi set <code>` 写入编码；玩家不能直接修改未启用的 trigger 目标。

| 分数 | 含义 | 处理函数 |
| --- | --- | --- |
| 0 | 显式初始化 | `acovia:poi_command/initialize_player` |
| 1 | 成员空闲 | 保留值，不触发分发 |
| 2 | 访客空闲 | 保留值，不触发分发 |
| 64–72 | 选择对应职业 | `acovia:poi_command/select_*` |
| 73 | 离开当前职业 | `acovia:poi_command/leave_job` |
| 96 | 当前服务器（仅提示） | `acovia:poi_command/switch_to_acovia` |
| 97 | 切换到 Kasomi | `acovia:poi_command/switch_to_kasomi` |
| 98 | 切换到 Create | `acovia:poi_command/switch_to_create` |
| 99 | 切换到登录服 | `acovia:poi_command/switch_to_login` |
| 其他 | 未定义 | 由 `reserved_state` 复位为 1 或 2 |

监听器 `advancement/tick_listener/trigger_command_poi` 使用 `minecraft:tick` 触发器，条件为 **分数不在 1–2 之间**：

```json
{
  "trigger": "minecraft:tick",
  "conditions": {
    "player": {
      "type": "minecraft:inverted",
      "term": {
        "type": "minecraft:entity_scores",
        "entity": "this",
        "scores": { "command_poi": { "min": 1, "max": 2 } }
      }
    }
  }
}
```

因此：

1. 分数不在 1–2 时触发，包括 0、64–73 与 96–99。`load` 对所有在线玩家执行 `enable`；未设置分数的玩家会被置为 0，随后由 `initialize_player` 初始化并复位为 1 或 2。
2. 奖励函数先撤回自身，再重新 `enable`，然后按分数分发。每个编码只处理一次。
3. 进入具体处理函数后，先由 `poi_command/reserved_state` 把分数恢复为保留值，再执行加入队伍、传送等动作；未匹配任何编码时，分发末尾也会调用它复位。

```mcfunction
execute if entity @s[advancements={acovia:welcome_to_acovia=true}] run return run scoreboard players set @s command_poi 1
scoreboard players set @s command_poi 2
```

成员为 1，访客为 2。1/2 位于监听器排除的 `[1,2]` 内，因此条件不成立，不会自我触发。

## 选择流程

```text
dialog job_select
  └─ trigger command_poi set 64
       └─ advancement tick_listener/trigger_command_poi
            └─ hook/advancement/trigger_command_poi
                 └─ poi_command/select_warrior
                      ├─ poi_command/reserved_state（复位分数）
                      ├─ job/set/warrior（team join + 提示 + 音效）
                      └─ dialog show @s acovia:job_selected
```

`select_*` 的顺序固定为：复位分数、加入队伍、显示确认对话框。加入队伍失败（例如队伍不存在）时，分数已经复位，玩家可重新打开菜单重试；但当前实现仍会无条件显示“选择成功”对话框，修改职业流程时应补队伍存在性检查。

`job/set/*` 只执行 `team join`、`tellraw` 与音效，不检查玩家身份。身份检查由调用方负责；当前所有调用方都先执行 `reserved_state`，因此访客与成员的分数状态不会混淆。

## 对话框

| 文件 | 类型 | 作用 |
| --- | --- | --- |
| `dialog/menu.json` | `multi_action` | 顶层菜单：Jobs、Switch Server |
| `dialog/job_select.json` | `multi_action` | 9 个职业按钮 + 离开职业；2 列；退出返回 `acovia:menu` |
| `dialog/job_selected.json` | `notice` | 选择成功提示，只有一个 OK 按钮 |
| `dialog/server_select.json` | `multi_action` | Acovia:Currently、Kasomi、Create、Login；退出返回 `acovia:menu` |

`job_select` 的每个按钮都是 `run_command`，命令为 `trigger command_poi set <code>`，编码必须与上表一致。新增或删除职业时，必须同时修改对话框按钮、`job/setup` 的队伍、`job/set/*`、`poi_command/select_*` 与分发函数中的编码分支。

## 初始化

### 新玩家

正式加入时，`welcome_to_acovia` 的奖励函数 `acovia:hook/new_player_gift` 依次执行：

```mcfunction
function acovia:poi_command/reserved_state
scoreboard players enable @s command_poi
recipe give @s acovia:control_panel
gamemode survival @s
loot give @s loot acovia:item/starter_kit
```

`reserved_state` 先把分数设为 1，避免加入瞬间被监听器当作未定义值；随后启用 trigger、解锁面板配方、切换生存模式并发放礼包。

### 显式初始化

`poi_command/initialize_player` 用于分数为 0 的情况，可被管理命令或调试流程调用：

```mcfunction
function acovia:poi_command/reserved_state
scoreboard players enable @s command_poi
recipe give @s acovia:control_panel
execute if entity @s[advancements={acovia:welcome_to_acovia=false}] run gamemode adventure @s
execute if entity @s[advancements={acovia:welcome_to_acovia=true}] run gamemode survival @s
```

它不发放礼包。礼包只由 `hook/new_player_gift` 发放，避免重复领取。

## 离开职业

`poi_command/leave_job` 先复位分数，再调用 `acovia:job/leave`。`job/leave` 依次检查 9 个队伍，命中第一个即离开并返回；未加入任何职业队伍时不执行操作。随后 `leave_job` 发送文字提示、actionbar 与音效。

## 扩展约束

新增职业必须满足以下条件：

1. 在 `job/setup` 中创建队伍并设置前缀。
2. 新建 `job/set/<name>.mcfunction`，执行 `team join`、提示与音效。
3. 新建 `poi_command/select_<name>.mcfunction`，依次调用 `reserved_state`、`job/set/<name>` 与 `job_selected` 对话框。
4. 在 `job/leave` 中加入对应队伍。
5. 在 `hook/advancement/trigger_command_poi` 中分配新编码，并在 `job_select` 中添加按钮。
6. 更新本页、[控制面板](/mc/docs/datapack/control-panel)与更新日志。

编码 1、2 是保留值，不得分配给职业。`0`、`64–73`、`96–99` 已占用；新职业使用 `74–95`，新功能使用各自区段（`3–31` 状态、`32–63` 控制面板保留、`100–127` 传送保留），不要直接占用保留区。

## 验证

```mcfunction
/scoreboard players get @s command_poi
/trigger command_poi set 64
/team list
/dialog show @s acovia:job_select
```

检查项：

1. 选择职业后聊天前缀立即变化，确认对话框出现。
2. 再次打开面板选择其他职业，旧队伍被替换而不是叠加。
3. 离开职业后前缀消失，分数回到 1 或 2。
4. 未加入的玩家（分数 2）不会因选择职业而获得成员身份。
