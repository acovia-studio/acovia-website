# acovia-website

Acovia 软件与工具站点。首页是工作室页，Acovia MC 服务器和开发文档位于 `/mc` 下。

首页与 `/mc` 服务器页保留独立布局。样式拆成共享基础（`public/assets/base.css`）、工作室页（`public/assets/studio.css`）与服务器页（`public/mc/acovia.css`），配色沿用 docs-go 的深色体系。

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
public/assets/base.css       两个页面的共享样式
public/assets/studio.css     工作室首页样式
public/mc/acovia.css         Acovia MC 服务器页样式
public/mc/acovia.js          复制地址按钮
public/_redirects            旧路径 301
```

首页胶片的图片和自托管字体不在仓库里：图片来自
`https://repo.acovia.net/resources/web/`，字体来自
`https://repo.acovia.net/resources/fonts/`。字体地址需要返回
`Access-Control-Allow-Origin`，否则浏览器会拒绝跨域的 `@font-face`。

## 服务器页胶片

`/mc` 服务器页底部的风景胶片引用 `https://repo.acovia.net/resources/web/webp/` 下的 WebP（640 与 1280 两个宽度），加载失败时回退到 `resources/web/pictures/` 的 PNG。仓库里不存放这些图片。

胶片宽度上限 960px，两边用渐隐过渡；一行 5 张，一屏最多露出 3 张。每张图各自循环（上行 54s、下行 66s，相邻画面错开 1/5 个周期），循环点落在窗口两侧的溢出区之外，所以不会出现整条胶片跳回起点的闪烁。

## 本地预览

安装 [docs-go](https://github.com/fovlin/docs-go)

```bash
docs-go dev
```
