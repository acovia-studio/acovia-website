# Acovia MC 开发文档

本文档是 `acovia-core` 数据包与 Acovia 服务端维护的参考手册。当前基线为 `acovia-core@ed6eca8`（2026-12-11 核对）；数据包更新后，应在同一次提交中修正文档并更新基线。

## 适用范围

| 项目 | 值 |
| --- | --- |
| 数据包 | `acovia-core` |
| 仓库 | `git@github.com:acovia-studio/acovia-core.git` |
| 文档基线 | `acovia-core@ed6eca8`（2026-12-11） |
| 命名空间 | `acovia` |
| `pack_format` | 121 |
| 目标版本 | Minecraft 26.x |
| 服务器版本 | 26.3 |

## 规范用语

本文档使用下列用语描述约束强度：

| 用语 | 含义 |
| --- | --- |
| 必须、不得 | 实现必须满足的约束；违反即视为数据包缺陷 |
| 应当、不应 | 除非有明确理由，否则应遵守的规则 |
| 可以 | 实现允许的选择 |
| 实现定义 | 由 Minecraft 版本、服务端核心或原版机制决定，本数据包不作保证 |

未加上述用语的行为描述为事实陈述，不构成额外约束。

## 文档结构

文档按“总览 → 定义 → 触发 → 行为 → 运维”的顺序组织。`acovia-core` 的四层结构见[数据包总览](/mc/docs/datapack)，各层的规范如下：

| 层 | 章节 | 内容 |
| --- | --- | --- |
| 总览 | [数据包总览](/mc/docs/datapack) | 分层、目录、加载与调度、准入模型、命令协议 |
| 定义 | [物品与配方](/mc/docs/datapack/items) | 自定义物品、组件、配方、礼包、权限令牌 |
| 定义 | [附魔](/mc/docs/datapack/enchantments) | 数据驱动附魔、效果、成本、商店 |
| 定义 | [多维度](/mc/docs/datapack/dimensions) | 维度定义、边界与保护、生命周期 |
| 定义 | [世界生成](/mc/docs/datapack/worldgen) | 生物群系、地物、放置规则 |
| 定义 | [控制面板](/mc/docs/datapack/control-panel) | 面板物品、使用循环、重新武装、菜单 |
| 触发 | [进度与判据](/mc/docs/datapack/advancements) | 成员身份、物品钩子、tick 监听、判据、复位 |
| 行为 | [内置函数](/mc/docs/datapack/functions) | 加载、周期任务、事件钩子、商店、发放、传送 |
| 行为 | [职业与菜单](/mc/docs/datapack/jobs) | 队伍、`command_poi` 协议、对话框、初始化 |

## 运维文档

| 章节 | 内容 |
| --- | --- |
| [本地开发与调试](/mc/docs/guide/dev) | 测试环境、安装、重载、命令、故障诊断 |
| [发布与版本](/mc/docs/guide/release) | 版本号、发布检查、打包、部署、回滚 |
| [存档备份](/mc/docs/maintain-save/backup) | 存档布局、文件作用、mc-saver、备份与恢复 |
| [区域迁移](/mc/docs/maintain-save/region-migration) | 区块文件、混合标记、迁移流程 |
| [管理员模式](/mc/docs/maintain-save/admin-mode) | 在单人存档中切换管理员元数据 |

## 一致性要求

1. 数据包中的标识符、默认值、价格与数量发生变化时，引用该数据的全部文档页面必须在同一提交中更新。
2. 玩家可见的变化必须记录于[更新日志](/mc/changelog)。
3. 涉及存档布局或迁移的改动必须先在副本上验证，并按[维护文档](/mc/docs/maintain-save)执行。
4. 文档中的示例以 `acovia-core` 的对应文件为准；示例省略的字段不构成对实现的约束。

## 参考

- [acovia-core](https://github.com/acovia-studio/acovia-core)：数据包源码，克隆地址 `git@github.com:acovia-studio/acovia-core.git`
- [docs-go](https://github.com/fovlin/docs-go)：本站使用的文档生成器
