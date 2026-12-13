# LibreTV（GitHub Pages 版）

一个纯静态的影视聚合站：搜索 → 选集 → 播放，全部在浏览器里完成，托管在 GitHub Pages 上，
跨域与 m3u8 分片靠一个 Cloudflare Worker 代理解决。

- 线上地址：https://mx-v.github.io/libertv/
- 上游项目：[LibreSpark/LibreTV](https://github.com/LibreSpark/LibreTV)（Apache-2.0），本仓库是基于其静态分支改造的部署版

## 怎么用

**手机（推荐加到桌面）**

1. 用 Safari 打开 https://mx-v.github.io/libertv/
2. 第一次会弹「免责声明」，点「我已了解」——只弹一次
3. 两种方式找片：
   - **搜索**：首页搜索框输入片名（如「庆余年」），回车
   - **浏览**：首页点「浏览资源」→ 选资源站 → 按分类/翻页浏览，不用输入关键词
4. 点结果卡片 → 弹出集数列表 → 点某一集，会在新标签页打开播放器
5. 想要像 App 一样：Safari 分享 → 添加到主屏幕

**电脑**：直接打开上面链接，用法一样。浏览页直达：https://mx-v.github.io/libertv/browse.html

**换片源**：右上角 ⚙ → 勾选/取消「普通资源」里的源 → 关闭。勾多个源会聚合搜索，结果更多但也更慢。

## 浏览页说明

浏览页适合「没有明确目标、想翻翻看有什么」的场景：

- **选资源站**：下拉切换内置源 or 你添加的自定义源（自定义源标注「（自定义）」）
- **分类**：自动读取该站的分类清单；但**多数采集源不支持按分类过滤**（点了可能没结果），能用的站（如魔都资源）点分类会真正筛选
- **分页**：每页 20 部，上一页/下一页翻页，支持上千页
- 点击任意卡片，和搜索结果一样弹出集数列表并播放

技术：浏览列表走 `api.js` 新增的 `/api/list` 端点（`ac=videolist&pg=&t=`），同样经 Worker 代理转发。

## 内置片源（2026-12-13 实测）

| 名称 | 接口 | 实测 |
|---|---|---|
| 非凡影视 | `https://api.ffzyapi.com` | ✅ 17 条 / 1.9s |
| 金鹰资源 | `https://jyzyapi.com` | ✅ 20 条 / 3.0s |
| 火狐资源 | `https://hhzyapi.com` | ✅ 20 条 / 2.5s |
| 红牛资源 | `https://www.hongniuzy2.com` | ✅ 20 条 / 3.2s |
| 光速资源 | `https://api.guangsuapi.com` | ✅ 20 条 / 3.3s |
| 虎牙资源 | `http://www.huyaapi.com` | ✅ 20 条 / 2.4s |
| 魔都资源 | `https://www.mdzyapi.com` | ✅ 19 条 / 2.1s |
| 360资源 | `https://360zy.com` | ✅ 20 条 / 1.7s |
| 百度资源 | `http://api.apibdzy.com` | ✅ 13 条 / 1.3s |

默认勾选前 4 个。搜索「斗罗」时的命中条数与耗时如上。

### 想再加源

右上角 ⚙ → 自定义 API → 填 `https://站点域名`（会自动补 `/api.php/provide/vod/`）→ 测试 → 保存。
最多 5 个自定义源，会和内置源一起参与聚合搜索。

判定一个站能不能用，看这个地址是否返回 JSON：

```
https://站点域名/api.php/provide/vod/?ac=videolist&wd=测试
```

返回里带 `"list":[...]` 就能用；返回 HTML（盾页）或 404 就不行。

### 未验证的候选（我这边在境外沙盒，测不通不代表你那边不行）

| 名称 | 接口 | 现象 |
|---|---|---|
| 暴风资源 | `https://bfzyapi.com` | 沙盒 TCP 超时 |
| 量子资源 | `https://cj.lziapi.com` | 沙盒 TCP 超时 |
| 索尼资源 | `https://suoniapi.com` | 沙盒 TCP 超时 |
| 天空资源 | `https://api.tiankongapi.com` | 沙盒 TCP 超时 |
| 极速资源 | `https://jszyapi.com` | 沙盒 TCP 超时 |
| 卧龙资源 | `https://wolongzyw.com` | 返回盾页（HTML） |
| 豆瓣资源 | `https://dbzy.com` | 接口 404 |
| 黑木耳 | `https://json.heimuer.xyz` | 返回非 JSON |

这类站通常是国内线路，你在手机上按上面的「判定方法」自己试一下，能返回 JSON 就加进去。

## 代理（关键）

GitHub Pages 只能放静态文件，没有服务端，所以：

- 所有采集接口请求、所有 m3u8 播放，都经过 `js/config.js` 第 4 行的 Worker：

```js
const PROXY_BASE = 'https://oh-proxy.2251974998.workers.dev';
```

- 这个 Worker 负责三件事：加 CORS 头、透传 Range、把 m3u8 里的分片地址重写成绝对地址。
- 换代理只改这一行，结尾由代码自动拼 `/?url=`。
- 自检：浏览器打开 `https://oh-proxy.2251974998.workers.dev/?ping=1`，返回
  `{"ok":true,"hls":true,"range":true,"ver":3}` 说明代理活着。

Worker 源码在 oh 项目的 `worker/worker.js`，与本站共用。

## 和上游的差异

| 改动 | 原因 |
|---|---|
| `js/config.js`：`PROXY_URL` 指向 Worker，内置源替换为 9 个实测可用的 | 上游默认 `/proxy/` 依赖 Vercel/Netlify 函数，GitHub Pages 没有 |
| `js/config.js`：删除成人源条目 | 保持站点干净 |
| `js/app.js`：默认勾选改为内置清单前 4 个，并清理已下线源 | 上游默认 `heimuer` 已失效，会导致「一个源都没勾」搜不出东西 |
| `js/app.js`：删除尾部误留的 Node `require(...)` 代码 | 浏览器里会抛 `require is not defined` |
| `player.html`：m3u8 一律走代理；封面图置空 | 解决 CDN 无跨域许可、第三方图床报错 |
| `index.html`：`{{PASSWORD}}` 占位符清空 | 否则密码框会用字面量 `{{PASSWORD}}` 当密码 |
| `config.js` / `app.js` / `browse.html`：新增「直达站」混合模式 | 无标准 API 的站不抠直链，直接打开原站由用户手动播放 |

## 直达站（混合模式）

标准苹果 CMS 源照常搜索+播放；抠不出 API 的网页站，改成「打开原站」卡片，点一下新标签打开原站，过盾/看广告/播放都由自己手动完成——不再死磕逆向直链。

- **预置**：`4kcz`（厂长资源），搜索入口 `/nimasile?q={kw}`。
- **设置**：设置面板里有「🔗 直达站」区，可勾选哪些站参与（存 localStorage `selectedDirectSites`），点 `+` 可**直接添加自定义直达站**（存 `customDirectSites`），自定义站带 ✕ 可删除。
- **首页搜索**：直达站会生成绿色「↗ 在「XX」打开搜索」卡片，混在搜索结果里；API 全失败时也会兜底显示，保证有结果可点。**自定义站自动参与**。
- **浏览页**：「选择资源站」下方有直达站快捷按钮，点击打开原站首页；**自定义站即时同步到这行**。

**添加自定义直达站（推荐，无需改代码）**：设置面板 → 「🔗 直达站」区 → 点 `+`，填三项：

| 字段 | 说明 | 示例 |
|---|---|---|
| 站点名称 | 显示名 | `某某影视` |
| 搜索地址 | 必须含 `{kw}` 占位符 | `https://xxx.com/search?q={kw}` |
| 首页地址 | 可选，留空自动取搜索地址的域名根 | `https://xxx.com/` |

加完即自动选中，首页搜索/浏览页快捷行都会出现；点 ✕ 删除并即时同步。

**或者改代码预置**：编辑 `js/config.js` 的 `DIRECT_SITES`：

```js
'xxx': { name: 'XX影视', searchUrl: 'https://xxx.com/search/{kw}', homeUrl: 'https://xxx.com/', note: '说明' }
```

`{kw}` 会替换成搜索词（自动 URL 编码）；没有搜索词的场景（浏览页按钮）打开 `homeUrl`。

> 为什么不把直达站塞进浏览页的「资源站」下拉框当成一个能浏览内容的源：直达站没有 API，拿不到资源列表，选了之后列表区只会是空的。所以它的合理形态是「快捷入口」——和 API 源在同一页，但点击是打开原站，而不是在这儿列内容。

## 部署

仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`。
推上去 1 分钟左右生效，地址是 `https://<用户名>.github.io/libertv/`。

## 免责

本站只是搜索与播放工具，不存储、不上传、不分发任何视频文件；所有内容来自第三方采集接口。
接口随时可能失效或变更，属正常现象，换源即可。
