# acovia-website

Acovia 小工作室站点。首页是工作室页，Acovia MC 服务器和开发文档位于 `/mc` 下。

首页与 `/mc` 服务器页保留独立布局，但视觉与博客一致：共享基础样式（`public/assets/base.css`）、MC 服务器页胶片样式（`public/mc/acovia.css`）和 docs-go 主题（`theme/theme.css`）。主题使用以 `#ff8001` 为锚点的橙色体系，所有主题色值满足 `(R-B):(G-B)=2:1`（色相 30°）；背景图和胶片来自 `https://repo.acovia.net/resources/web/webp/`。

## 构建

```bash
./build.sh
```

输出到 `dist/`。`public/index.html` 是工作室首页，`public/mc/index.html` 是 Acovia MC 服务器首页；docs-go 构建后会把 `public/` 复制到站点根目录。

## 结构

```text
config/docs.json             docs-go 站点配置
config/sidebar.json          文档侧边栏
docs/mc/                     Acovia MC 页面：about / gameplay / changelog
docs/mc/docs/                开发文档
public/index.html            工作室首页
public/mc/index.html         Acovia MC 服务器首页
public/assets/base.css       首页与 MC 页的共享样式
public/assets/acovia-hexagon.svg  橙色主题标志
public/mc/acovia.css         Acovia MC 服务器页胶片样式
theme/theme.css              docs-go 自定义主题
public/mc/acovia.js          复制地址按钮
public/_redirects            旧路径 301
```

背景图与胶片图片不存放在仓库里，直接引用
`https://repo.acovia.net/resources/web/webp/`：首页使用 `acovia-1.webp`，
文档页与 MC 页使用 `acovia-7.webp`。字体来自
`https://repo.acovia.net/resources/fonts/`，字体地址需要返回
`Access-Control-Allow-Origin`，否则浏览器会拒绝跨域的 `@font-face`。

## 服务器页胶片

`/mc` 服务器页底部的风景胶片引用 `https://repo.acovia.net/resources/web/webp/` 下的 WebP（640 与 1280 两个宽度），加载失败时回退到 `resources/web/pictures/` 的 PNG。仓库里不存放这些图片。

`/mc` 首页 hero 右侧的在线状态卡片请求 `https://hub.acovia.net/api/status`（反向代理到 Nekovia），读取 `online` / `max` / `players` 字段，每 30 秒刷新一次；`max` 为顶层 `max_players` 全局容量（`0` 表示不限，此时隐藏最大人数和进度条），请求失败时显示“状态不可用”。

胶片宽度上限 960px，两边用渐隐过渡；一行 5 张，一屏最多露出 3 张。每张图各自循环（上行 54s、下行 66s，相邻画面错开 1/5 个周期），循环点落在窗口两侧的溢出区之外，所以不会出现整条胶片跳回起点的闪烁。

## 本地预览

安装 [docs-go](https://github.com/fovlin/docs-go)

```bash
docs-go dev
```
